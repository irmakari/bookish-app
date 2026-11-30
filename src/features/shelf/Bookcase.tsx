import { type ReactNode, type RefObject, useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/ui';
import { type Book, type BookStatus } from '@/data/books';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, shade, themed } from '@/theme';

import { BookSpine } from './BookSpine';
import { Decor } from './decor';
import {
  BOOK_GAP,
  fillShelves,
  type ShelfEntry,
  type ShelfItem,
  shelfItems,
  spineHeight,
  STACK_WIDTH,
} from './layout';

const SHELF_HEIGHT = 138;
const BOARD = 12;
const FRAME = 10;
// Room at each end of a shelf, inside the frame.
const INSET = 10;

type Rect_ = { x: number; y: number; width: number; height: number };

type BookcaseProps = {
  entries: ShelfEntry[];
  // Books outside the filter stay on the shelf, faded, so the shelf keeps
  // its shape whatever is picked.
  filter?: BookStatus | null;
  // Fairy lights along the top of each shelf, and lit candles.
  lit: boolean;
  // Someone else's shelf: their books, without the reader's dust and ribbons.
  borrowed?: boolean;
  // Books carrying a post-it, by book id, with its colour.
  notes?: Record<string, string>;
  onBookPress?: (book: Book) => void;
  // Rearranging: hold anything and drag it to a new place.
  editing?: boolean;
  onMove?: (from: number, to: number) => void;
  onRemove?: (index: number) => void;
  // Told when a drag starts and ends, so the page can stop scrolling meanwhile.
  onDragging?: (dragging: boolean) => void;
  // The page's scroll view: it waits while a hold might turn into a drag.
  scrollRef?: RefObject<unknown>;
};

export function Bookcase({
  entries,
  filter = null,
  lit,
  borrowed = false,
  notes = {},
  onBookPress,
  editing = false,
  onMove,
  onRemove,
  onDragging,
  scrollRef,
}: BookcaseProps) {
  const [width, setWidth] = useState(0);
  const inner = width - FRAME * 2 - INSET * 2;
  // The reader's own shelf can always be rearranged by holding a book;
  // edit mode adds removing decorations and locks the page while touching.
  const movable = !borrowed && !!onMove;
  const shelves = inner > 0 ? fillShelves(shelfItems(entries), inner) : [];
  const matches = (book: Book) => !filter || book.status === filter;

  // Where everything sits on screen, measured as a drag begins.
  const refs = useRef(new Map<number, View>());
  const rects = useRef(new Map<number, Rect_>());
  const register = useCallback((index: number, view: View | null) => {
    if (view) refs.current.set(index, view);
    else refs.current.delete(index);
  }, []);

  // Stable, so a drag in progress is not cancelled when the shelf redraws.
  const startDrag = useCallback((index: number) => {
    // Nothing here may redraw the shelf: on iOS that would cancel the drag.
    tapFeedback();
    rects.current.clear();
    refs.current.forEach((view, key) =>
      view.measureInWindow((x, y, w, h) => rects.current.set(key, { x, y, width: w, height: h })),
    );
  }, []);

  const touch = useCallback((touching: boolean) => onDragging?.(touching), [onDragging]);

  const cancelDrag = useCallback(() => {}, []);

  // Drops before or after whatever is nearest the finger, favouring the
  // shelf the finger is on.
  const drop = useCallback((from: number, x: number, y: number) => {
    let best: { index: number; score: number; after: boolean } | null = null;
    rects.current.forEach((rect, index) => {
      if (index === from) return;
      const cx = rect.x + rect.width / 2;
      const bottom = rect.y + rect.height;
      const dy = y > bottom + BOARD ? y - bottom : y < bottom - SHELF_HEIGHT ? bottom - SHELF_HEIGHT - y : 0;
      const score = Math.abs(x - cx) + dy * 4;
      if (!best || score < best.score) best = { index, score, after: x > cx };
    });
    if (!best) return;
    const target = best as { index: number; after: boolean };
    tapFeedback();
    onMove?.(from, target.after ? target.index + 1 : target.index);
  }, [onMove]);


  return (
    <View
      style={[styles.frame, editing && styles.frameEditing]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <FrameGrain />
      {shelves.map((shelf, index) => (
        <View key={index} style={styles.shelf}>
          {/* Open at the top on the reader's own shelf, so a book can be lifted out. */}
          <View style={[styles.back, movable && styles.open]}>
            <BackShade />
            {lit ? <FairyLights width={width - FRAME * 2} seed={index} /> : null}
            <View style={styles.row}>
              {shelf.map((item, position) => {
                const spacing = { marginLeft: position === 0 ? 0 : BOOK_GAP + (item.kind === 'book' ? 0 : 6) };
                const content = (
                  <Item
                    item={item}
                    matches={matches}
                    lit={lit}
                    borrowed={borrowed}
                    notes={notes}
                    onBookPress={onBookPress}
                    inert={editing}
                  />
                );
                return movable ? (
                  <Draggable
                    editing={editing}
                    key={`${itemKey(item)}-${item.index}`}
                    index={item.index}
                    style={spacing}
                    register={register}
                    onStart={startDrag}
                    onDrop={drop}
                    onCancel={cancelDrag}
                    onTouch={touch}
                    scrollRef={scrollRef}
                    removable={editing && item.kind === 'decor'}
                    onRemove={onRemove}
                  >
                    {content}
                  </Draggable>
                ) : (
                  <View key={`${itemKey(item)}-${item.index}`} style={spacing}>
                    {content}
                  </View>
                );
              })}
            </View>
          </View>
          <Board />
        </View>
      ))}
    </View>
  );
}

function itemKey(item: ShelfItem): string {
  if (item.kind === 'book') return item.book.id;
  if (item.kind === 'stack') return item.books.map((book) => book.id).join('+');
  return item.decor;
}

type ItemProps = {
  item: ShelfItem;
  matches: (book: Book) => boolean;
  lit: boolean;
  borrowed: boolean;
  notes: Record<string, string>;
  onBookPress?: (book: Book) => void;
  inert: boolean;
};

function Item({ item, matches, lit, borrowed, notes, onBookPress, inert }: ItemProps) {
  if (item.kind === 'book') {
    return (
      <BookSpine
        book={item.book}
        height={spineHeight(item.book, SHELF_HEIGHT)}
        dimmed={!matches(item.book)}
        borrowed={borrowed}
        note={notes[item.book.id]}
        onPress={onBookPress}
        inert={inert}
      />
    );
  }
  if (item.kind === 'stack') return <Stack books={item.books} matches={matches} />;
  return <Decor kind={item.decor} lit={lit} />;
}

type DraggableProps = {
  index: number;
  editing: boolean;
  onCancel: () => void;
  onTouch: (touching: boolean) => void;
  scrollRef?: RefObject<unknown>;
  style: object;
  children: ReactNode;
  register: (index: number, view: View | null) => void;
  onStart: (index: number) => void;
  onDrop: (index: number, x: number, y: number) => void;
  removable: boolean;
  onRemove?: (index: number) => void;
};

// Hold, then drag: the thing lifts off the shelf and follows the finger.
function Draggable({
  index,
  editing,
  onCancel,
  onTouch,
  scrollRef,
  style,
  children,
  register,
  onStart,
  onDrop,
  removable,
  onRemove,
}: DraggableProps) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const lifted = useSharedValue(0);

  // Hold to pick up, then drag. Nothing here touches React state while the
  // finger is down: a redraw mid-drag stops the book following the finger on
  // iOS. The page scroll simply waits for the drag, which gives up at once if
  // the finger moves before the hold has fired, so swiping still scrolls.
  const held = useSharedValue(false);
  const downX = useSharedValue(0);
  const downY = useSharedValue(0);
  const gesture = useMemo(() => {
    const hold = Gesture.LongPress()
      .minDuration(260)
      .maxDistance(10)
      .shouldCancelWhenOutside(false)
      .onStart(() => {
        held.set(true);
        lifted.set(1);
        scheduleOnRN(onStart, index);
      });
    let drag = Gesture.Pan()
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
        if (!touch) return;
        const moved = Math.abs(touch.absoluteX - downX.value) + Math.abs(touch.absoluteY - downY.value);
        if (moved > 10) manager.fail();
      })
      .onUpdate((event) => {
        x.set(event.translationX);
        y.set(event.translationY);
      })
      .onEnd((event) => {
        const moved = Math.abs(event.translationX) + Math.abs(event.translationY);
        if (moved >= 12) scheduleOnRN(onDrop, index, event.absoluteX, event.absoluteY);
      })
      .onFinalize(() => {
        held.set(false);
        x.set(0);
        y.set(0);
        lifted.set(0);
      });
    if (scrollRef) drag = drag.blocksExternalGesture(scrollRef as never);
    return Gesture.Simultaneous(hold, drag);
  }, [index, onStart, onDrop, scrollRef, x, y, lifted, held, downX, downY]);

  const moving = useAnimatedStyle(() => ({
    zIndex: lifted.value ? 30 : 0,
    opacity: lifted.value ? 0.92 : 1,
    transform: [
      { translateX: x.value },
      { translateY: y.value - lifted.value * 8 },
      { scale: 1 + lifted.value * 0.06 },
      { rotate: `${lifted.value * -3}deg` },
    ],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View ref={(view: View | null) => register(index, view)} style={[style, moving]}>
        {children}
        {removable && onRemove ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kaldır"
            onPress={() => onRemove(index)}
            hitSlop={8}
            style={styles.remove}
          >
            <Icon name="close" size={12} color="textOnAccent" strokeWidth={2.5} />
          </Pressable>
        ) : null}
        {editing ? <View style={styles.handle} pointerEvents="none" /> : null}
      </Animated.View>
    </GestureDetector>
  );
}

// Books lying flat, one on another, slightly out of line.
function Stack({ books, matches }: { books: Book[]; matches: (book: Book) => boolean }) {
  return (
    <View style={{ width: STACK_WIDTH }}>
      {[...books].reverse().map((book, index) => {
        const thickness = Math.round(Math.min(22, Math.max(12, 9 + book.pages / 40)));
        return (
          <View
            key={book.id}
            style={[
              styles.lying,
              {
                height: thickness,
                width: STACK_WIDTH - (index % 2 === 0 ? 4 : 0),
                marginLeft: index % 2 === 0 ? 4 : 0,
                backgroundColor: book.spine,
                borderColor: shade(book.spine, -0.25),
                opacity: matches(book) ? 1 : 0.22,
              },
            ]}
          >
            <View style={[styles.lyingLabel, { backgroundColor: book.ink }]} />
          </View>
        );
      })}
    </View>
  );
}

// The dark back of each compartment, deepest just under the board above.
function BackShade() {
  return (
    <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 10 10">
      <Defs>
        <LinearGradient id="back" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.caseBackDeep} stopOpacity={1} />
          <Stop offset="0.35" stopColor={colors.caseBack} stopOpacity={1} />
          <Stop offset="1" stopColor={colors.caseBack} stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id="sides" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.35} />
          <Stop offset="0.06" stopColor="#000000" stopOpacity={0} />
          <Stop offset="0.94" stopColor="#000000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.35} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={10} height={10} fill="url(#back)" />
      <Rect x={0} y={0} width={10} height={10} fill="url(#sides)" />
    </Svg>
  );
}

// The board each row of books stands on: a lit front edge and a shadow below.
function Board() {
  return (
    <View style={styles.board}>
      <View style={styles.boardEdge} />
      <View style={styles.boardShadow} />
    </View>
  );
}

// Faint wood grain over the frame.
function FrameGrain() {
  return (
    <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
      {[8, 23, 41, 57, 72, 88].map((y, index) => (
        <Path
          key={y}
          d={`M0 ${y} C 25 ${y + (index % 2 ? 2 : -2)}, 60 ${y + (index % 2 ? -1.5 : 1.5)}, 100 ${y}`}
          stroke={colors.caseFrameDark}
          strokeWidth={0.4}
          fill="none"
          opacity={0.45}
        />
      ))}
    </Svg>
  );
}

// A string of warm bulbs hanging in a loose curve along the top.
function FairyLights({ width, seed }: { width: number; seed: number }) {
  const sag = 10;
  const count = Math.max(6, Math.round(width / 30));
  const offset = seed % 2 === 0 ? 0 : 0.5;
  const points = Array.from({ length: count }, (_, index) => {
    const t = (index + 0.5 + offset * 0.4) / count;
    return { x: t * width, y: 6 + Math.sin(t * Math.PI * 3) * (sag / 2) + sag / 2 };
  });
  const wire = `M0 8 ${points.map((point) => `L${point.x.toFixed(1)} ${(point.y - 2).toFixed(1)}`).join(' ')} L${width} 8`;

  return (
    <Svg style={styles.lights} width={width} height={34} pointerEvents="none">
      <Path d={wire} stroke="#1A120D" strokeWidth={0.8} fill="none" opacity={0.8} />
      {points.map((point, index) => (
        <Circle key={`g${index}`} cx={point.x} cy={point.y + 3} r={9} fill={colors.bulb} opacity={0.13} />
      ))}
      {points.map((point, index) => (
        <Circle key={`b${index}`} cx={point.x} cy={point.y + 3} r={2.4} fill={colors.bulb} />
      ))}
    </Svg>
  );
}

const styles = themed(() => ({
  frame: {
    padding: FRAME,
    paddingBottom: FRAME - 2,
    borderRadius: radii.control,
    backgroundColor: colors.caseFrame,
    overflow: 'hidden',
    // The case's own shadow on the page, kept soft: the app is mostly flat.
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  frameEditing: {
    // A dashed line round the case says it can be rearranged.
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.accent,
  },
  shelf: {
    // The board above the first shelf is the frame itself.
  },
  open: {
    overflow: 'visible',
  },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  // A soft outline on everything that can be moved.
  handle: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  back: {
    height: SHELF_HEIGHT + 10,
    justifyContent: 'flex-end',
    overflow: 'hidden',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: INSET,
  },
  lights: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  board: {
    height: BOARD,
    backgroundColor: colors.caseShelf,
    marginHorizontal: -FRAME,
    marginBottom: 2,
  },
  boardEdge: {
    height: 2,
    backgroundColor: colors.caseFrameLight,
    opacity: 0.7,
  },
  boardShadow: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: -2,
    height: 2,
    backgroundColor: '#000000',
    opacity: 0.18,
  },
  lying: {
    borderRadius: 1.5,
    borderWidth: 0.5,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  lyingLabel: {
    height: 2,
    width: '55%',
    alignSelf: 'center',
    opacity: 0.8,
    borderRadius: 1,
  },
}));
