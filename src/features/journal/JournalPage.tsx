import { Image } from 'expo-image';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import type { Book } from '@/data/books';
import type { Paper, Placement } from '@/features/library/libraryStore';
import { fonts } from '@/theme';

import { type JournalItem, PAGE_RATIO } from './journalModel';
import { Sticker } from './Sticker';
import { t } from '@/i18n';

// Pages are designed 300 units wide; everything scales from that, so the
// same page draws as a small preview or full screen.
const BASE = 300;
// How near a page's side a thing is let go to go onto the page beside.
const EDGE = 0.06;

type JournalPageProps = {
  book: Book;
  items: JournalItem[];
  paper: Paper;
  width: number;
  pageNumber?: number;
  // Without these the page is a picture: nothing can be touched.
  onTapItem?: (item: JournalItem) => void;
  onMoveItem?: (item: JournalItem, placement: Placement) => void;
  // The scroll the pages sit in, which waits while something is held.
  scrollRef?: React.RefObject<unknown>;
  empty?: string;
};

export function JournalPage({
  book,
  items,
  paper,
  width,
  pageNumber,
  onTapItem,
  onMoveItem,
  scrollRef,
  empty,
}: JournalPageProps) {
  const height = width * PAGE_RATIO;
  const u = width / BASE;
  const editable = !!onMoveItem;

  return (
    <View style={[styles.page, { width, height, backgroundColor: paperColor[paper] }]}>
      <PaperPattern paper={paper} width={width} height={height} u={u} />
      {/* The gutter's shade along the left edge, where the page meets the spine. */}
      <View style={[styles.gutter, { width: 14 * u }]} pointerEvents="none" />
      {items.length === 0 && empty ? (
        <View style={styles.empty} pointerEvents="none">
          <Text style={[styles.emptyText, { fontSize: 20 * u, lineHeight: 26 * u }]}>{empty}</Text>
        </View>
      ) : null}
      {items.map((item) =>
        editable ? (
          <EditableItem
            key={item.id}
            item={item}
            book={book}
            width={width}
            height={height}
            u={u}
            onTap={onTapItem}
            onMove={onMoveItem}
            scrollRef={scrollRef}
          />
        ) : (
          <Anchor key={item.id} item={item} width={width} height={height}>
            <View style={{ transform: [{ rotate: `${item.placement.rot}deg` }, { scale: item.placement.scale }] }}>
              <ItemView item={item} book={book} u={u} />
            </View>
          </Anchor>
        ),
      )}
      {pageNumber ? (
        <Text style={[styles.number, { fontSize: 15 * u, bottom: 8 * u, right: 12 * u }]} pointerEvents="none">
          {pageNumber}
        </Text>
      ) : null}
    </View>
  );
}

// A box centred on the item's spot, so items of any size sit where placed.
const BOX = 260;
function Anchor({
  item,
  width,
  height,
  children,
}: {
  item: JournalItem;
  width: number;
  height: number;
  children: React.ReactNode;
}) {
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: item.placement.x * width - BOX / 2,
        top: item.placement.y * height - BOX / 2,
        width: BOX,
        height: BOX,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </View>
  );
}

// Tap to open, hold then drag to move, pinch to size, twist to turn.
function EditableItem({
  item,
  book,
  width,
  height,
  u,
  onTap,
  onMove,
  scrollRef,
}: {
  item: JournalItem;
  book: Book;
  width: number;
  height: number;
  u: number;
  onTap?: (item: JournalItem) => void;
  onMove: (item: JournalItem, placement: Placement) => void;
  scrollRef?: React.RefObject<unknown>;
}) {
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const pinch = useSharedValue(1);
  const twist = useSharedValue(0);
  const held = useSharedValue(false);
  const lifted = useSharedValue(0);
  const downX = useSharedValue(0);
  const downY = useSharedValue(0);
  const { placement } = item;

  const gesture = useMemo(() => {
    const save = (dx: number, dy: number, scale: number, turn: number) => {
      // Let go at the page's side, it goes onto the page beside, near the
      // side it came in from.
      const side = leavingTo(placement, placement.x + dx / width);
      if (side) {
        onMove(item, {
          ...placement,
          page: placement.page + side,
          x: side < 0 ? 0.72 : 0.28,
          y: Math.min(0.86, Math.max(0.12, placement.y + dy / height)),
        });
        return;
      }
      onMove(item, {
        page: placement.page,
        // Kept far enough from the edges that nothing hangs off the page.
        x: Math.min(0.8, Math.max(0.2, placement.x + dx / width)),
        y: Math.min(0.86, Math.max(0.12, placement.y + dy / height)),
        rot: Math.round(placement.rot + turn),
        scale: Math.min(2.2, Math.max(0.5, placement.scale * scale)),
      });
    };
    const tap = Gesture.Tap()
      .maxDuration(250)
      .onEnd((_, success) => {
        if (success && onTap) scheduleOnRN(onTap, item);
      });
    let hold = Gesture.LongPress()
      .minDuration(220)
      .maxDistance(10)
      .shouldCancelWhenOutside(false)
      .onStart(() => {
        held.set(true);
        lifted.set(1);
      });
    const drag = Gesture.Pan()
      .manualActivation(true)
      .shouldCancelWhenOutside(false)
      .onTouchesDown((event) => {
        const touch = event.allTouches[0];
        if (!touch) return;
        downX.set(touch.absoluteX);
        downY.set(touch.absoluteY);
      })
      .onTouchesMove((event, manager) => {
        if (held.value) {
          manager.activate();
          return;
        }
        const touch = event.allTouches[0];
        if (touch && Math.abs(touch.absoluteX - downX.value) + Math.abs(touch.absoluteY - downY.value) > 10) {
          manager.fail();
        }
      })
      .onUpdate((event) => {
        tx.set(event.translationX);
        ty.set(event.translationY);
      })
      .onEnd((event) => {
        scheduleOnRN(save, event.translationX, event.translationY, 1, 0);
      })
      .onFinalize(() => {
        held.set(false);
        lifted.set(0);
      });
    const zoom = Gesture.Pinch()
      .onUpdate((event) => {
        pinch.set(event.scale);
      })
      .onEnd((event) => {
        scheduleOnRN(save, 0, 0, event.scale, 0);
      });
    const turn = Gesture.Rotation()
      .onUpdate((event) => {
        twist.set((event.rotation * 180) / Math.PI);
      })
      .onEnd((event) => {
        scheduleOnRN(save, 0, 0, 1, (event.rotation * 180) / Math.PI);
      });
    if (scrollRef) hold = hold.blocksExternalGesture(scrollRef as never);
    return Gesture.Simultaneous(tap, hold, drag, zoom, turn);
  }, [item, placement, width, height, onTap, onMove, scrollRef, tx, ty, pinch, twist, held, lifted, downX, downY]);

  // Once a new placement has arrived as props, the live offsets go back to rest.
  const key = `${placement.x}:${placement.y}:${placement.rot}:${placement.scale}`;
  useEffect(() => {
    tx.set(0);
    ty.set(0);
    pinch.set(1);
    twist.set(0);
  }, [key, tx, ty, pinch, twist]);
  const style = useAnimatedStyle(() => {
    // Held over the page's side, it shrinks a little and fades: let go,
    // and it goes onto the page beside.
    const leaving = lifted.value && leavingTo(placement, placement.x + tx.value / width) ? 1 : 0;
    return {
      zIndex: lifted.value ? 20 : 1,
      opacity: 1 - leaving * 0.4,
      transform: [
        { translateX: tx.value },
        { translateY: ty.value },
        { rotate: `${placement.rot + twist.value}deg` },
        { scale: placement.scale * pinch.value * (1 + lifted.value * 0.06 - leaving * 0.18) },
      ],
      shadowOpacity: lifted.value ? 0.3 : 0,
    };
  });

  // Pinching and turning need two fingers; with a screen reader the same
  // changes are actions on the thing itself.
  const act = (name: string) => {
    const change: Record<string, Partial<Placement>> = {
      increment: { scale: Math.min(2.2, placement.scale + 0.15) },
      decrement: { scale: Math.max(0.5, placement.scale - 0.15) },
      turnLeft: { rot: placement.rot - 8 },
      turnRight: { rot: placement.rot + 8 },
    };
    if (name === 'activate') onTap?.(item);
    else if (change[name]) onMove(item, { ...placement, ...change[name] });
  };

  return (
    <Anchor item={item} width={width} height={height}>
      <GestureDetector gesture={gesture}>
        <Animated.View
          style={[styles.lift, style]}
          accessible
          accessibilityRole="button"
          accessibilityLabel={itemLabel(item)}
          accessibilityActions={[
            { name: 'activate', label: t().journal.edit },
            { name: 'increment', label: t().journal.bigger },
            { name: 'decrement', label: t().journal.smaller },
            { name: 'turnLeft', label: t().journal.turnLeft },
            { name: 'turnRight', label: t().journal.turnRight },
          ]}
          onAccessibilityAction={(event) => act(event.nativeEvent.actionName)}
        >
          <ItemView item={item} book={book} u={u} />
        </Animated.View>
      </GestureDetector>
    </Anchor>
  );
}

// Which page beside a thing dragged to `x` (a share of the page's width)
// would go onto: -1 the one before, 1 the next, 0 none. There is none
// before the first.
function leavingTo(placement: Placement, x: number): number {
  'worklet';
  if (x < EDGE && placement.page > 0) return -1;
  if (x > 1 - EDGE) return 1;
  return 0;
}

// What a screen reader says for a thing on the page.
function itemLabel(item: JournalItem): string {
  switch (item.kind) {
    case 'note':
      return t().journal.noteLabel(item.page, item.text);
    case 'quote':
      return t().journal.quoteLabel(item.text);
    case 'photo':
      return item.caption ? t().journal.photoLabel(item.caption) : t().journal.kinds.photo;
    case 'sticker':
      return t().journal.kinds.sticker;
    case 'postit':
      return t().journal.postitLabel(item.text);
  }
}

// What each kind of thing looks like on the page.
export function ItemView({ item, book, u }: { item: JournalItem; book: Book; u: number }) {
  switch (item.kind) {
    case 'note':
      return (
        <View style={[styles.note, { width: 132 * u, padding: 10 * u, paddingTop: 14 * u }]}>
          <View style={[styles.tape, { width: 44 * u, height: 14 * u, top: -6 * u }]} />
          {/* Shared with friends says so beside the page; private notes say nothing. */}
          {item.page || item.shared ? (
            <Text style={[styles.noteMeta, { fontSize: 13 * u }]}>
              {[item.page ? t().common.page(item.page) : '', item.shared ? t().journal.shared : ''].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          <Text style={[styles.noteText, { fontSize: 16 * u, lineHeight: 19 * u }]} numberOfLines={7}>
            {item.text}
          </Text>
        </View>
      );
    case 'quote':
      if (item.photoUri) {
        return (
          <View style={[styles.polaroid, { width: 120 * u, padding: 7 * u, paddingBottom: 8 * u }]}>
            <Image source={{ uri: item.photoUri }} style={{ width: 106 * u, height: 106 * u, backgroundColor: '#ddd' }} contentFit="cover" />
            <Text style={[styles.polaroidQuote, { fontSize: 13 * u, lineHeight: 16 * u, marginTop: 5 * u }]} numberOfLines={2}>
              “{item.text}”
            </Text>
            {item.page ? (
              <Text style={[styles.polaroidPage, { fontSize: 11 * u, lineHeight: 13 * u }]}>{t().common.page(item.page)}</Text>
            ) : null}
          </View>
        );
      }
      return (
        <View style={[styles.quote, { width: 156 * u, padding: 12 * u, backgroundColor: book.spine }]}>
          <Text style={[styles.quoteText, { color: book.ink, fontSize: 12.5 * u, lineHeight: 17 * u }]} numberOfLines={8}>
            “{item.text}”
          </Text>
          {item.page ? (
            <Text style={[styles.quoteMeta, { color: book.ink, fontSize: 8.5 * u, marginTop: 6 * u }]}>{t().common.page(item.page)}</Text>
          ) : null}
        </View>
      );
    case 'photo':
      return (
        <View style={[styles.polaroid, { width: 108 * u, padding: 7 * u, paddingBottom: 4 * u }]}>
          <Image source={{ uri: item.uri }} style={{ width: 94 * u, height: 94 * u, backgroundColor: '#ddd' }} contentFit="cover" />
          <Text style={[styles.caption, { fontSize: 14 * u, lineHeight: 20 * u }]} numberOfLines={1}>
            {item.caption ?? ' '}
          </Text>
        </View>
      );
    case 'sticker':
      return <Sticker kind={item.sticker} size={58 * u} />;
    case 'postit':
      return (
        <View style={[styles.postit, { width: 112 * u, minHeight: 104 * u, padding: 10 * u }]}>
          <Text style={[styles.postitText, { fontSize: 15 * u, lineHeight: 18 * u }]} numberOfLines={5}>
            {item.text}
          </Text>
          <Text style={[styles.postitFrom, { fontSize: 13 * u }]}>— {item.from}</Text>
        </View>
      );
  }
}

export const paperColor: Record<Paper, string> = {
  cream: '#FBF7F0',
  lined: '#FCFAF4',
  grid: '#FAF8F2',
  kraft: '#CDAA80',
};

function PaperPattern({ paper, width, height, u }: { paper: Paper; width: number; height: number; u: number }) {
  if (paper === 'cream') return null;
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height} pointerEvents="none">
      {paper === 'lined' ? (
        <>
          {Array.from({ length: Math.floor(height / (22 * u)) }, (_, i) => (
            <Line key={i} x1={0} x2={width} y1={(i + 2) * 22 * u} y2={(i + 2) * 22 * u} stroke="#B9C9DD" strokeWidth={0.8} />
          ))}
          <Line x1={34 * u} x2={34 * u} y1={0} y2={height} stroke="#E3A3A3" strokeWidth={1} />
        </>
      ) : null}
      {paper === 'grid' ? (
        <>
          {Array.from({ length: Math.ceil(width / (18 * u)) }, (_, i) => (
            <Line key={`v${i}`} x1={i * 18 * u} x2={i * 18 * u} y1={0} y2={height} stroke="#DCD5C6" strokeWidth={0.6} />
          ))}
          {Array.from({ length: Math.ceil(height / (18 * u)) }, (_, i) => (
            <Line key={`h${i}`} x1={0} x2={width} y1={i * 18 * u} y2={i * 18 * u} stroke="#DCD5C6" strokeWidth={0.6} />
          ))}
        </>
      ) : null}
      {paper === 'kraft' ? (
        <>
          {Array.from({ length: 60 }, (_, i) => (
            <Circle key={i} cx={(i * 97.3) % width} cy={(i * 163.7) % height} r={0.9 * u} fill="#8A6440" opacity={0.35} />
          ))}
          {Array.from({ length: 18 }, (_, i) => (
            <Path
              key={`f${i}`}
              d={`M${(i * 71.1) % width} ${(i * 131.3) % height} q ${5 * u} ${-2 * u} ${12 * u} ${1 * u}`}
              stroke="#8A6440"
              strokeWidth={0.6}
              opacity={0.35}
              fill="none"
            />
          ))}
        </>
      ) : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  page: {
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    overflow: 'hidden',
  },
  gutter: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0,0,0,0.06)',
  },
  empty: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: '14%',
  },
  emptyText: {
    fontFamily: fonts.hand,
    color: '#8A908B',
    textAlign: 'center',
  },
  number: {
    position: 'absolute',
    fontFamily: fonts.hand,
    color: '#8A908B',
  },
  lift: {
    shadowColor: '#000000',
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  note: {
    backgroundColor: '#FFFDF7',
    shadowColor: '#1F2422',
    shadowOpacity: 0.16,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  tape: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(233,196,106,0.65)',
  },
  noteMeta: {
    fontFamily: fonts.handStrong,
    color: '#8A908B',
  },
  noteText: {
    fontFamily: fonts.hand,
    color: '#1F2422',
  },
  quote: {
    borderRadius: 2,
    shadowColor: '#1F2422',
    shadowOpacity: 0.18,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  quoteText: {
    fontFamily: fonts.serifItalic,
  },
  quoteMeta: {
    fontFamily: fonts.sansStrong,
    letterSpacing: 0.8,
    opacity: 0.85,
  },
  polaroid: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    shadowColor: '#1F2422',
    shadowOpacity: 0.22,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
  },
  caption: {
    fontFamily: fonts.hand,
    color: '#2B302D',
  },
  polaroidQuote: {
    alignSelf: 'stretch',
    fontFamily: fonts.hand,
    color: '#2B302D',
    paddingLeft: 2,
    paddingRight: 5,
  },
  polaroidPage: {
    alignSelf: 'stretch',
    fontFamily: fonts.handStrong,
    color: '#8A908B',
    textAlign: 'right',
    paddingHorizontal: 2,
  },
  postit: {
    backgroundColor: '#F7DC7C',
    justifyContent: 'space-between',
    shadowColor: '#1F2422',
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowOffset: { width: 1, height: 3 },
  },
  postitText: {
    fontFamily: fonts.hand,
    color: '#2B302D',
  },
  postitFrom: {
    fontFamily: fonts.handStrong,
    color: '#3D4541',
    textAlign: 'right',
  },
});
