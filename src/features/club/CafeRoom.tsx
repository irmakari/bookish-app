import { Image } from 'expo-image';
import { type ReactNode, useEffect, useState } from 'react';
import { type ImageSourcePropType, type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  Easing,
  FadeOut,
  Keyframe,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Mask, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Avatar as Photo, Text } from '@/components/ui';
import type { Avatar } from '@/features/avatar/avatar';
import type { Figure } from '@/features/avatar/figures';
import { FigureImage } from '@/features/avatar/FigureImage';

import {
  CHAIR_SPRITE,
  GROUND,
  readerPicture,
  ROOM_IMAGE,
  ROOM_PREVIEW,
  SEATS,
  type Seat,
  TABLE_TOPS,
  seatIsInPicture,
  spriteBox,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './cafeScene';

export type RoomReader = {
  id: string;
  seatId: string;
  avatar: Avatar;
  name: string;
  avatarUri?: string;
  // Reading, or away on a short break.
  status: 'reading' | 'break';
  mine: boolean;
};

// One thing drawn in the room: a reader (a figure in their colours) or a
// plain picture (an empty chair, a table top).
type Drawn = {
  key: string;
  depth: number;
  source?: ImageSourcePropType;
  figure?: Figure;
  avatar?: Avatar;
  box: { left: number; top: number; width: number; height: number };
  shown: number;
  mirrored: boolean;
};

type CafeRoomProps = {
  readers: RoomReader[];
  // Dims the room, with a lamp lit wherever someone reads.
  evening?: boolean;
  onPressReader: (id: string) => void;
  onPressSeat: (seatId: string) => void;
  // A spot to glide the camera to; a new key glides again to the same spot.
  focus?: { x: number; y: number; key: number };
  // Room taken by the bars over the top and bottom of the screen: the café
  // can be dragged that much further, so nothing has to stay under them.
  insets?: { top: number; bottom: number };
  // How much closer than the whole room it opens: for a small still picture
  // of the room, where readers would otherwise be specks.
  closer?: number;
  // A small card beside one reader, which stays beside them as the room
  // moves; a tap on nothing in particular says so, to put it away.
  card?: { readerId: string; content: ReactNode };
  onPressNothing?: () => void;
};

// One world point is one point on screen at zoom 1. The café always fills
// the screen; past twice that, the picture runs out of detail.
const CLOSE_STEP = 1.5;
const MAX_ZOOM = 2.2;

const INK = '#F4EBDD';
const GLASS = 'rgba(20, 14, 10, 0.62)';

const seatsById = new Map(SEATS.map((seat) => [seat.id, seat]));

// The café as a picture bigger than the screen: drag to look around, pinch or
// double-tap to come closer, tap a reader to see who they are, tap an empty
// chair to sit on it.
export function CafeRoom({
  readers,
  evening,
  onPressReader,
  onPressSeat,
  focus,
  insets = { top: 0, bottom: 0 },
  closer = 1,
  card,
  onPressNothing,
}: CafeRoomProps) {
  const [view, setView] = useState({ width: 0, height: 0 });
  // The café picture is big and arrives last: until it has, a blurred
  // preview stands in and nobody is drawn, so readers never float in the dark.
  const [roomLoaded, setRoomLoaded] = useState(false);
  // Pulled all the way out, the café still fills the screen.
  const minZoom = view.width ? Math.max(view.width / WORLD_WIDTH, view.height / WORLD_HEIGHT) : 1;
  const closeZoom = Math.min(MAX_ZOOM, minZoom * CLOSE_STEP);

  const zoom = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const start = useSharedValue({ zoom: 1, x: 0, y: 0, focalX: 0, focalY: 0 });

  const seated = readers
    .map((reader) => ({ reader, seat: seatsById.get(reader.seatId) }))
    .filter((entry): entry is { reader: RoomReader; seat: Seat } => !!entry.seat)
    // Nearer the bottom of the picture is nearer the eye: drawn last.
    .sort((a, b) => a.seat.y - b.seat.y);
  const taken = new Set(seated.map((entry) => entry.seat.id));

  // What answers a tap, nearest first: readers, then free chairs.
  const box = (seat: Seat) => {
    const { sprite, shown } = readerPicture(seat, 'woman');
    const b = spriteBox(sprite, seat.x, seat.y, seat.mirrored);
    return {
      left: b.left,
      top: b.top,
      right: b.left + b.width,
      bottom: b.top + b.height * shown,
    };
  };
  const readerHits = [...seated].reverse().map(({ reader, seat }) => ({ id: reader.id, ...box(seat) }));
  const seatHits = SEATS.filter((seat) => !taken.has(seat.id)).map((seat) => ({
    id: seat.id,
    ...box(seat),
  }));

  // Where the room may sit at a zoom: never past its own edges, except that
  // its top and bottom may slide out from under the bars.
  const limits = (scale: number) => {
    'worklet';
    const spareX = view.width - WORLD_WIDTH * scale;
    const spareY = view.height - WORLD_HEIGHT * scale;
    return {
      minX: spareX < 0 ? spareX : spareX / 2,
      maxX: spareX < 0 ? 0 : spareX / 2,
      minY: Math.min(0, spareY) - insets.bottom,
      maxY: Math.max(0, spareY) + insets.top,
    };
  };
  const clamp = (value: number, min: number, max: number) => {
    'worklet';
    return Math.min(max, Math.max(min, value));
  };

  // Glide to the asked-for spot when the room opens and whenever asked again.
  useEffect(() => {
    if (!view.width) return;
    const target = focus ?? { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
    const next = Math.min(MAX_ZOOM, minZoom * closer);
    const { minX, maxX, minY, maxY } = limits(next);
    // The middle of the space between the bars.
    const middleY = insets.top + (view.height - insets.top - insets.bottom) / 2;
    zoom.set(withTiming(next, { duration: 450 }));
    x.set(
      withTiming(clamp(view.width / 2 - target.x * next, minX, maxX), {
        duration: 450,
      }),
    );
    y.set(
      withTiming(clamp(middleY - target.y * next, minY, maxY), {
        duration: 450,
      }),
    );
    // Only when the room is measured or asked to look somewhere new.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.width, view.height, focus?.key]);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width !== view.width || height !== view.height) setView({ width, height });
  };

  // One finger drags; two fingers belong to the pinch, which also follows
  // where the fingers move.
  const pan = Gesture.Pan()
    .maxPointers(1)
    .onStart(() => {
      start.set({ ...start.get(), x: x.get(), y: y.get() });
    })
    .onUpdate((event) => {
      const s = start.get();
      const { minX, maxX, minY, maxY } = limits(zoom.get());
      x.set(clamp(s.x + event.translationX, minX, maxX));
      y.set(clamp(s.y + event.translationY, minY, maxY));
    })
    .onEnd((event) => {
      const { minX, maxX, minY, maxY } = limits(zoom.get());
      x.set(withDecay({ velocity: event.velocityX, clamp: [minX, maxX] }));
      y.set(withDecay({ velocity: event.velocityY, clamp: [minY, maxY] }));
    });

  const pinch = Gesture.Pinch()
    .onStart((event) => {
      start.set({
        zoom: zoom.get(),
        x: x.get(),
        y: y.get(),
        focalX: event.focalX,
        focalY: event.focalY,
      });
    })
    .onUpdate((event) => {
      const s = start.get();
      const next = clamp(s.zoom * event.scale, minZoom, MAX_ZOOM);
      const ratio = next / s.zoom;
      // Keep the spot under the fingers under the fingers.
      const { minX, maxX, minY, maxY } = limits(next);
      zoom.set(next);
      x.set(clamp(event.focalX - (s.focalX - s.x) * ratio, minX, maxX));
      y.set(clamp(event.focalY - (s.focalY - s.y) * ratio, minY, maxY));
    });

  // Double-tap comes closer to the spot, and again goes back out.
  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((event) => {
      const from = zoom.get();
      const next = from < closeZoom - 0.05 ? closeZoom : minZoom;
      const ratio = next / from;
      const { minX, maxX, minY, maxY } = limits(next);
      zoom.set(withTiming(next, { duration: 300 }));
      x.set(
        withTiming(clamp(event.x - (event.x - x.get()) * ratio, minX, maxX), {
          duration: 300,
        }),
      );
      y.set(
        withTiming(clamp(event.y - (event.y - y.get()) * ratio, minY, maxY), {
          duration: 300,
        }),
      );
    });

  const tap = Gesture.Tap().onEnd((event) => {
    const k = zoom.get();
    const worldX = (event.x - x.get()) / k;
    const worldY = (event.y - y.get()) / k;
    const inside = (b: { left: number; top: number; right: number; bottom: number }) =>
      worldX >= b.left && worldX <= b.right && worldY >= b.top && worldY <= b.bottom;
    const reader = readerHits.find(inside);
    if (reader) {
      scheduleOnRN(onPressReader, reader.id);
      return;
    }
    const free = seatHits.find(inside);
    if (free) scheduleOnRN(onPressSeat, free.id);
    else if (onPressNothing) scheduleOnRN(onPressNothing);
  });

  const gesture = Gesture.Race(Gesture.Simultaneous(pan, pinch), Gesture.Exclusive(doubleTap, tap));

  const room = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: zoom.get() }],
  }));

  const carded = card ? seated.find((entry) => entry.reader.id === card.readerId) : undefined;

  return (
    <View style={styles.viewport}>
      <GestureDetector gesture={gesture}>
        <View style={[styles.viewport, { backgroundColor: evening ? '#120E0C' : GROUND }]} onLayout={onLayout}>
          <Animated.View style={[styles.room, room]}>
            {/* Kept at full size: shrunk to the screen first, it would blur when zoomed. */}
            <Image
              source={ROOM_IMAGE}
              placeholder={ROOM_PREVIEW}
              placeholderContentFit="fill"
              transition={250}
              onLoad={() => setRoomLoaded(true)}
              style={StyleSheet.absoluteFill}
              contentFit="fill"
              allowDownscaling={false}
            />
            {roomLoaded ? (
              <Animated.View entering={FadeIn.duration(300)} style={StyleSheet.absoluteFill}>
                {/* Readers, empty chairs and the tops of the tables some readers
                sit behind, from the back of the room to the front. */}
                {[
                  ...seated.map(({ reader, seat }) => {
                    const { sprite, shown } = readerPicture(seat, reader.avatar.body);
                    const b = spriteBox(sprite, seat.x, seat.y, seat.mirrored);
                    return {
                      key: reader.id,
                      depth: seat.depth ?? seat.y,
                      figure: sprite.figure,
                      avatar: reader.avatar,
                      box: b,
                      shown,
                      mirrored: seat.mirrored,
                    };
                  }),
                  ...SEATS.filter((seat) => !taken.has(seat.id) && !seat.behind && !seatIsInPicture(seat)).map((seat) => ({
                    key: `chair-${seat.id}`,
                    depth: seat.depth ?? seat.y,
                    source: CHAIR_SPRITE.source,
                    box: spriteBox(CHAIR_SPRITE, seat.x, seat.y, seat.mirrored),
                    shown: 1,
                    mirrored: seat.mirrored,
                  })),
                  ...TABLE_TOPS.map((top) => ({
                    key: top.key,
                    depth: top.depth,
                    source: top.source,
                    box: {
                      left: top.left,
                      top: top.top,
                      width: top.width,
                      height: top.height,
                    },
                    shown: 1,
                    mirrored: false,
                  })),
                ]
                  .sort((a, b) => a.depth - b.depth)
                  .map(({ key, source, figure, avatar, box: b, shown, mirrored }: Drawn) => (
                    // A reader behind a table is cut at the waist, under the table top.
                    <View
                      key={key}
                      style={[
                        styles.sprite,
                        styles.clip,
                        {
                          left: b.left,
                          top: b.top,
                          width: b.width,
                          height: b.height * shown,
                        },
                      ]}
                    >
                      {figure && avatar ? (
                        <FigureImage
                          figure={figure}
                          avatar={avatar}
                          width={b.width}
                          height={b.height}
                          style={mirrored && styles.mirrored}
                        />
                      ) : (
                        <Image
                          source={source}
                          contentFit="fill"
                          style={[{ width: b.width, height: b.height }, mirrored && styles.mirrored]}
                        />
                      )}
                    </View>
                  ))}
                {evening ? <EveningLight seats={seated.map((entry) => entry.seat)} /> : null}
              </Animated.View>
            ) : null}
          </Animated.View>
          {/* Bubbles stay the same size whatever the zoom, above each head. */}
          {roomLoaded &&
            seated.map(({ reader, seat }) => (
              <ReaderTag key={reader.id} reader={reader} seat={seat} zoom={zoom} x={x} y={y} nameZoom={minZoom * 1.4} />
            ))}
        </View>
      </GestureDetector>
      {/* Outside the room's gestures, so what is on the card answers its own taps. */}
      {roomLoaded && card && carded ? (
        <ReaderCard
          key={card.readerId}
          seat={carded.seat}
          body={carded.reader.avatar.body}
          zoom={zoom}
          x={x}
          y={y}
          view={view}
          insets={insets}
        >
          {card.content}
        </ReaderCard>
      ) : null}
    </View>
  );
}

// The card over a reader, as a map shows one over a place: above their
// bubble, pointing down at it, and moving with them as the room pans and
// zooms. Too near the top of the screen, it hangs under their feet instead.
// The same size whatever the zoom.
const CARD_WIDTH = 204;
const ARROW = 16;
const PAPER = '#FBF5EA';
// It opens quietly: a short fade and the slightest grow, no bounce.
const CARD_OPEN = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.96 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: Easing.out(Easing.quad) },
}).duration(140);

function ReaderCard({
  seat,
  body,
  zoom,
  x,
  y,
  view,
  insets,
  children,
}: {
  seat: Seat;
  body: Avatar['body'];
  zoom: SharedValue<number>;
  x: SharedValue<number>;
  y: SharedValue<number>;
  view: { width: number; height: number };
  insets: { top: number; bottom: number };
  children: ReactNode;
}) {
  const [height, setHeight] = useState(100);
  const { sprite } = readerPicture(seat, body);
  const b = spriteBox(sprite, seat.x, seat.y, seat.mirrored);
  const across = sprite.headX ?? 0.5;
  const headX = b.left + b.width * (seat.mirrored ? 1 - across : across);
  const headY = b.top + b.height * (sprite.headTop ?? 0);
  const footY = b.top + b.height;
  // Where the card sits and where its point is, worked out together.
  const spot = () => {
    'worklet';
    const k = zoom.get();
    const atX = x.get() + headX * k;
    // The tip of the point just over the reader's bubble.
    const tip = y.get() + headY * k - BUBBLE - 6;
    let top = tip - ARROW / 2 - height;
    const under = top < insets.top + 8;
    if (under) top = y.get() + footY * k + 6 + ARROW / 2;
    top = Math.min(top, view.height - insets.bottom - height - 8);
    const left = Math.min(Math.max(8, atX - CARD_WIDTH / 2), view.width - CARD_WIDTH - 8);
    const pointX = Math.min(Math.max(20, atX - left), CARD_WIDTH - 20);
    return { left, top, under, pointX };
  };
  const place = useAnimatedStyle(() => {
    const { left, top } = spot();
    return { transform: [{ translateX: left }, { translateY: top }] };
  });
  const point = useAnimatedStyle(() => {
    const { under, pointX } = spot();
    return {
      transform: [
        { translateX: pointX - ARROW / 2 },
        { translateY: under ? -ARROW / 2 : height - ARROW / 2 },
        { rotate: '45deg' },
      ],
    };
  });
  return (
    <Animated.View style={[styles.cardSlot, place]}>
      <Animated.View entering={CARD_OPEN} exiting={FadeOut.duration(100)}>
        <Animated.View style={[styles.cardPoint, point]} />
        <View style={styles.card} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
          {children}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

// Evening: the café goes dim, and around each reader the dark opens up into
// a warm pool of lamplight, so the readers themselves stay lit.
function EveningLight({ seats }: { seats: Seat[] }) {
  const pool = (seat: Seat) => ({
    x: seat.x - 110,
    y: seat.y - 150,
    width: 220,
    height: 200,
  });
  return (
    <Svg pointerEvents="none" width={WORLD_WIDTH} height={WORLD_HEIGHT} style={StyleSheet.absoluteFill}>
      <Defs>
        {/* In the mask, white keeps the dark and black clears it. */}
        <RadialGradient id="hole" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.95} />
          <Stop offset="0.5" stopColor="#000000" stopOpacity={0.7} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="warm" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor="#FFC57A" stopOpacity={0.18} />
          <Stop offset="1" stopColor="#FFC57A" stopOpacity={0} />
        </RadialGradient>
        <Mask id="dark" x={0} y={0} width={WORLD_WIDTH} height={WORLD_HEIGHT} maskUnits="userSpaceOnUse">
          <Rect x={0} y={0} width={WORLD_WIDTH} height={WORLD_HEIGHT} fill="#FFFFFF" />
          {seats.map((seat) => (
            <Rect key={seat.id} {...pool(seat)} fill="url(#hole)" />
          ))}
        </Mask>
      </Defs>
      <Rect x={0} y={0} width={WORLD_WIDTH} height={WORLD_HEIGHT} fill="rgba(10, 10, 30, 0.58)" mask="url(#dark)" />
      {seats.map((seat) => (
        <Rect key={seat.id} {...pool(seat)} fill="url(#warm)" />
      ))}
    </Svg>
  );
}

// The bubble over a reader's head, the same size on screen whatever the zoom.
const BUBBLE = 22;
const NAME_WIDTH = 120;
const GREEN = '#7AB070';
const BRASS = '#C9A15A';

// Who sits where: a small bubble with their picture above their head, ringed
// green while they read. Names would cover each other in a full room, so a
// name shows beside its bubble only once the room is zoomed in; the
// reader's own bubble is ringed in brass and always says "Sen".
function ReaderTag({
  reader,
  seat,
  zoom,
  x,
  y,
  nameZoom,
}: {
  reader: RoomReader;
  seat: Seat;
  zoom: SharedValue<number>;
  x: SharedValue<number>;
  y: SharedValue<number>;
  nameZoom: number;
}) {
  const { sprite } = readerPicture(seat, reader.avatar.body);
  const b = spriteBox(sprite, seat.x, seat.y, seat.mirrored);
  const across = sprite.headX ?? 0.5;
  const headX = b.left + b.width * (seat.mirrored ? 1 - across : across);
  const headY = b.top + b.height * (sprite.headTop ?? 0);
  const mine = reader.mine;
  const place = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() + headX * zoom.get() - BUBBLE / 2 },
      { translateY: y.get() + headY * zoom.get() - BUBBLE - 1 },
    ],
  }));
  const named = useAnimatedStyle(() => ({
    opacity: mine ? 1 : Math.min(1, Math.max(0, (zoom.get() - nameZoom) / (nameZoom * 0.1))),
  }));
  // A first name is enough to know who it is.
  const shortName = reader.name.split(' ')[0].slice(0, 12);
  const ring = mine ? BRASS : reader.status === 'break' ? 'rgba(244, 235, 221, 0.6)' : GREEN;
  return (
    <Animated.View pointerEvents="none" style={[styles.tagSlot, place]}>
      <View style={[styles.bubble, { borderColor: ring }]}>
        <Photo uri={reader.avatarUri} name={reader.name} size={BUBBLE - 4} />
      </View>
      <Animated.View style={[styles.nameSlot, seat.nameSide === 'right' ? styles.nameRight : styles.nameLeft, named]}>
        <View style={styles.name}>
          <Text variant="caption" numberOfLines={1} style={styles.nameText}>
            {reader.status === 'break' ? `☕ ${shortName}` : shortName}
          </Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  viewport: {
    flex: 1,
    overflow: 'hidden',
  },
  room: {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    transformOrigin: 'top left',
  },
  sprite: {
    position: 'absolute',
  },
  clip: {
    overflow: 'hidden',
  },
  mirrored: {
    transform: [{ scaleX: -1 }],
  },
  tagSlot: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: BUBBLE,
    height: BUBBLE,
  },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GLASS,
  },
  nameSlot: {
    position: 'absolute',
    top: 2,
    width: NAME_WIDTH,
  },
  nameRight: {
    left: BUBBLE + 3,
    alignItems: 'flex-start',
  },
  nameLeft: {
    left: -(NAME_WIDTH + 3),
    alignItems: 'flex-end',
  },
  name: {
    maxWidth: NAME_WIDTH,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9,
    backgroundColor: GLASS,
  },
  cardSlot: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: CARD_WIDTH,
  },
  card: {
    width: CARD_WIDTH,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 7,
    borderRadius: 16,
    backgroundColor: PAPER,
    shadowColor: '#2A1A10',
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  // The point under the card: a turned square, half hidden by the card.
  cardPoint: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: ARROW,
    height: ARROW,
    borderRadius: 2,
    backgroundColor: PAPER,
    shadowColor: '#2A1A10',
    shadowOpacity: 0.28,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  // Smaller than any text on the app's pages: the names float over a scene
  // and must not hide it.
  nameText: {
    color: INK,
    fontSize: 11,
    lineHeight: 14,
  },
});
