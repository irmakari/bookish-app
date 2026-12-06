import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { colors, fonts } from '@/theme';

import { BookCover } from './BookCover';
import { person } from '@/features/feed/feedStore';

import { finishOpening, type Opening, useOpening } from './openBook';
import { FirstJournalPage, spreadGeometry, TitlePage } from './OpenBookSpread';

// The beats of taking a book down, in milliseconds. Closing plays them backwards.
const PULL = 220;
const TURN = 460;
const OPEN = 560;
const HOLD = 240;
// A book put back already shut first slides from the middle of the page to
// where an open one ends up once closed, then goes back the same way.
const SLIDE = 380;

// Drawn over everything, at the root, so the book can travel between the
// shelf and the open book at the top of its page.
export function BookOpenHost() {
  const opening = useOpening();
  if (!opening) return null;
  return <MovingBook key={`${opening.book.id}-${opening.mode}`} opening={opening} />;
}

function MovingBook({ opening }: { opening: Opening }) {
  const { book, from, mode, owner, shutWidth } = opening;
  const shut = mode === 'close' && shutWidth !== undefined;
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Lands exactly where the book page draws its open book.
  const spread = spreadGeometry(screen.width, insets.top);
  const width = spread.pageWidth;
  const height = spread.pageHeight;
  const to = { x: spread.left + width, y: spread.top };
  // Where a shut book's cover lies on its page: in the middle, as wide as drawn there.
  const lying = { x: spread.left + width - (shutWidth ?? width) / 2, width: shutWidth ?? width };

  const start = mode === 'open' ? 0 : 1;
  const pull = useSharedValue(start);
  const turn = useSharedValue(start);
  const open = useSharedValue(shut ? 0 : start);
  // 1 while a shut book still lies in the middle of its page.
  const shift = useSharedValue(shut ? 1 : 0);
  // The page colour over the shelf, and the whole layer at the very end.
  const veil = useSharedValue(start);
  const fade = useSharedValue(1);

  useEffect(() => {
    const ease = Easing.bezier(0.22, 1, 0.36, 1);
    const swing = Easing.inOut(Easing.cubic);
    if (mode === 'open') {
      // The page appears underneath, already open, once the book has opened.
      const show = () => router.push({ pathname: '/book/[id]', params: { id: book.id, from: 'shelf', ...(owner ? { friend: owner } : {}) } });
      pull.set(withTiming(1, { duration: PULL, easing: Easing.out(Easing.quad) }));
      turn.set(withDelay(PULL, withTiming(1, { duration: TURN, easing: ease })));
      veil.set(withDelay(PULL, withTiming(1, { duration: TURN })));
      open.set(
        withDelay(
          PULL + TURN,
          withTiming(1, { duration: OPEN, easing: swing }, (done) => {
            if (done) scheduleOnRN(show);
          }),
        ),
      );
      fade.set(
        withDelay(
          PULL + TURN + OPEN + HOLD,
          withTiming(0, { duration: 220 }, (done) => {
            if (done) scheduleOnRN(finishOpening);
          }),
        ),
      );
      return;
    }
    // Closing: the page goes from under the book at once; the book then
    // closes (or, already shut, slides over to where it would have closed),
    // turns back to its spine and slides into its slot.
    const timer = setTimeout(() => {
      if (router.canGoBack()) router.back();
    }, 16);
    const closing = shut ? SLIDE : OPEN;
    if (shut) shift.set(withTiming(0, { duration: SLIDE, easing: swing }));
    else open.set(withTiming(0, { duration: OPEN, easing: swing }));
    turn.set(withDelay(closing, withTiming(0, { duration: TURN, easing: ease })));
    veil.set(withDelay(closing, withTiming(0, { duration: TURN })));
    pull.set(
      withDelay(
        closing + TURN,
        withTiming(0, { duration: PULL, easing: Easing.in(Easing.quad) }, (done) => {
          if (done) scheduleOnRN(finishOpening);
        }),
      ),
    );
    return () => clearTimeout(timer);
  }, [book.id, mode, owner, shut, pull, turn, open, shift, veil, fade]);

  const layer = useAnimatedStyle(() => ({ opacity: fade.value }));
  const backdrop = useAnimatedStyle(() => ({ opacity: veil.value }));

  // From the spine's place to the right-hand page of the open book, growing
  // from a spine's width to a page's as it turns.
  const travel = useAnimatedStyle(() => {
    const t = turn.value;
    const lift = interpolate(pull.value, [0, 1], [0, -from.height * 0.22]);
    return {
      left: interpolate(t, [0, 1], [from.x, to.x + (lying.x - to.x) * shift.value]),
      top: interpolate(t, [0, 1], [from.y + lift, to.y]),
      width: interpolate(t, [0, 1], [from.width, width + (lying.width - width) * shift.value]),
      height: interpolate(t, [0, 1], [from.height, height]),
      transform: [{ rotate: `${interpolate(t, [0, 0.5, 1], [0, -4, 0])}deg` }],
    };
  });

  const spineFace = useAnimatedStyle(() => ({
    opacity: turn.value < 0.5 ? 1 : 0,
    transform: [{ scaleX: interpolate(turn.value, [0, 0.5], [1, 0.05], Extrapolation.CLAMP) }],
  }));

  // The front cover swings round to face you, then opens on its hinge.
  const coverFace = useAnimatedStyle(() => ({
    opacity: turn.value >= 0.5 && open.value < 0.5 ? 1 : 0,
    transformOrigin: 'left center',
    transform: [
      { perspective: 1200 },
      // A shut cover drawn narrower or wider than a page fits itself to it.
      { scaleX: interpolate(turn.value, [0.5, 1], [0.05, 1], Extrapolation.CLAMP) * (1 + (lying.width / width - 1) * shift.value) },
      { rotateY: `${interpolate(open.value, [0, 0.5], [0, -90], Extrapolation.CLAMP)}deg` },
    ],
  }));

  // The inside of the cover, with the bookplate, coming down to the left.
  const coverInside = useAnimatedStyle(() => ({
    opacity: open.value >= 0.5 ? 1 : 0,
    transformOrigin: 'right center',
    transform: [{ perspective: 1200 }, { rotateY: `${interpolate(open.value, [0.5, 1], [90, 0], Extrapolation.CLAMP)}deg` }],
  }));

  // Not under a shut book's cover, which may be narrower than the page.
  const firstPage = useAnimatedStyle(() => ({ opacity: !shut && turn.value >= 0.98 ? 1 : 0 }));

  return (
    <Animated.View style={[StyleSheet.absoluteFill, layer]} pointerEvents="auto">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }, backdrop]} />
      <Animated.View style={[styles.book, travel]}>
        <Animated.View style={[StyleSheet.absoluteFill, firstPage]}>
          <FirstJournalPage book={book} width={width} />
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: book.spine }, styles.spine, spineFace]}>
          <Text numberOfLines={1} style={[styles.spineTitle, { color: book.ink, width: from.height * 0.8 }]}>
            {book.title}
          </Text>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, coverFace]}>
          <BookCover book={book} width={width} />
        </Animated.View>

        <Animated.View style={[styles.inside, { width, height, left: -width }, coverInside]}>
          <TitlePage
            book={book}
            width={width}
            ownerName={owner ? person(owner)?.name : undefined}
            ownerId={owner ?? undefined}
            ownerHandle={owner ? person(owner)?.handle : undefined}
          />
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  book: {
    position: 'absolute',
    shadowColor: '#000000',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
  },
  spine: {
    borderRadius: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  spineTitle: {
    fontFamily: fonts.serif,
    fontSize: 11,
    textAlign: 'center',
    transform: [{ rotate: '90deg' }],
  },
  inside: {
    position: 'absolute',
    top: 0,
  },
});
