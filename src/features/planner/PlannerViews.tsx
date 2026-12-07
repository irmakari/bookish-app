import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { Icon } from '@/components/ui';
import type { Planner } from '@/data/planner';
import { ENDPAPER } from '@/features/book/OpenBookSpread';
import { PAGE_RATIO } from '@/features/journal/journalModel';
import { fonts, isDarkColor } from '@/theme';
import { t } from '@/i18n';

// A planner is a little squatter than a novel: about A5.
export const PLANNER_RATIO = 1.42;

// The planner shut: the photo of its cover with a hinge on the left.
export function PlannerCover({ planner, width }: { planner: Planner; width: number }) {
  const height = Math.round(width * PLANNER_RATIO);
  const ink = isDarkColor(planner.spine) ? '#F4EDE2' : '#2A1F1A';
  return (
    <View style={[styles.cover, { width, height, backgroundColor: planner.spine }]}>
      {planner.coverUri ? (
        <Image source={{ uri: planner.coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <Text numberOfLines={3} style={[styles.coverTitle, { color: ink, fontSize: Math.max(8, width * 0.12), padding: width * 0.12 }]}>
          {planner.title}
        </Text>
      )}
      <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
        <Defs>
          <LinearGradient id={`p-${planner.id}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.3} />
            <Stop offset="0.05" stopColor="#FFFFFF" stopOpacity={0.12} />
            <Stop offset="0.08" stopColor="#000000" stopOpacity={0.08} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.05} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill={`url(#p-${planner.id})`} />
      </Svg>
    </View>
  );
}

type SpreadProps = {
  planner: Planner;
  pageWidth: number;
  // Shown on an empty spread: a tap to add the intro page.
  onAdd?: () => void;
  onPress?: () => void;
  // On the planner's own page: a tap shuts it to show the cover.
  onShut?: () => void;
};

// The planner open at its first spread: the intro page photo laid over both
// pages, with the fold down the middle. Empty pages until there is one.
export function PlannerSpread({ planner, pageWidth, onAdd, onPress, onShut }: SpreadProps) {
  const width = pageWidth * 2;
  const height = Math.round(pageWidth * PAGE_RATIO);
  if (!planner.spreadUri) {
    return (
      <Pressable
        accessibilityRole={onAdd || onShut ? 'button' : undefined}
        accessibilityLabel={onAdd ? t().planner.addIntro : onShut ? t().planner.close : t().planner.emptyIntro}
        disabled={!onAdd && !onShut}
        onPress={onAdd ?? onShut}
        style={[styles.spread, { width, height }]}
      >
        <View style={[styles.page, styles.leftPage, { width: pageWidth, height }]} />
        <View style={[styles.page, styles.rightPage, { width: pageWidth, height }]} />
        <Fold height={height} pageWidth={pageWidth} />
        <View style={styles.empty} pointerEvents="none">
          <Icon name={onAdd ? 'camera' : 'sparkle'} size={22} color="textSecondary" />
          <Text style={styles.emptyText}>{onAdd ? t().planner.addIntro : t().planner.emptyIntro}</Text>
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessibilityRole={onPress || onShut ? 'button' : 'image'}
      accessibilityLabel={onShut ? t().planner.close : t().planner.spread(planner.title)}
      disabled={!onPress && !onShut}
      onPress={onPress ?? onShut}
      style={[styles.spread, { width, height }]}
    >
      <SpreadPhoto uri={planner.spreadUri} width={width} height={height} />
      <Fold height={height} pageWidth={pageWidth} />
    </Pressable>
  );
}

// The intro page photo. A photo from the server takes a moment: until it is
// in, a soft light passes over the paper so the pages don't look empty.
function SpreadPhoto({ uri, width, height }: { uri: string; width: number; height: number }) {
  const [shownUri, setShownUri] = useState<string>();
  const loading = shownUri !== uri;
  return (
    <View style={[styles.photo, { width, height }]}>
      {loading ? <Sheen width={width} height={height} /> : null}
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={200}
        onLoad={() => setShownUri(uri)}
        onError={() => setShownUri(uri)}
      />
    </View>
  );
}

function Sheen({ width, height }: { width: number; height: number }) {
  const band = Math.round(width * 0.45);
  const sweep = useSharedValue(0);
  useEffect(() => {
    sweep.set(withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.quad) }), -1, false));
  }, [sweep]);
  const moving = useAnimatedStyle(() => ({
    transform: [{ translateX: -band + sweep.get() * (width + band) }],
  }));
  return (
    <Animated.View exiting={FadeOut.duration(200)} pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim]}>
      <Animated.View style={[{ width: band, height }, moving]}>
        <Svg width={band} height={height}>
          <Defs>
            <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.85} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={band} height={height} fill="url(#sheen)" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

type FlipProps = {
  planner: Planner;
  pageWidth: number;
  // Where the planner is heading: shut with its cover up, or open again.
  shut: boolean;
  // Lie shut from the first frame instead of shutting in front of the reader.
  startShut?: boolean;
  // The cover was tapped while the planner lay shut.
  onOpen: () => void;
  // The planner has finished opening and lies flat again.
  onOpened: () => void;
};

// The planner being shut where it lies, and opened again, the way a book on
// its page is: the left page lifts on the spine and comes down over the
// right one, cover up, and the shut planner slides to the middle.
export function PlannerFlip({ planner, pageWidth, shut, startShut = false, onOpen, onOpened }: FlipProps) {
  const height = Math.round(pageWidth * PAGE_RATIO);
  const coverWidth = Math.round(height / PLANNER_RATIO);
  // 0 lies open, 1 is shut.
  const progress = useSharedValue(startShut ? 1 : 0);

  useEffect(() => {
    progress.set(
      withTiming(shut ? 1 : 0, { duration: 620, easing: Easing.inOut(Easing.cubic) }, (finished) => {
        if (finished && !shut) scheduleOnRN(onOpened);
      }),
    );
  }, [shut, progress, onOpened]);

  const scene = useAnimatedStyle(() => ({
    transform: [{ translateX: (-progress.get() * coverWidth) / 2 }],
  }));
  // First half: the left page stands up on the spine.
  const leaf = useAnimatedStyle(() => ({
    opacity: progress.get() < 0.5 ? 1 : 0,
    transform: [{ perspective: 1400 }, { rotateY: `${interpolate(progress.get(), [0, 0.5], [0, 90], 'clamp')}deg` }],
  }));
  // Second half: its other side, the cover, comes down on the right.
  const cover = useAnimatedStyle(() => ({
    opacity: progress.get() < 0.5 ? 0 : 1,
    transform: [{ perspective: 1400 }, { rotateY: `${interpolate(progress.get(), [0.5, 1], [-90, 0], 'clamp')}deg` }],
  }));
  // The right page goes as the cover lands on it.
  const page = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.75, 1], [1, 0], 'clamp'),
  }));
  const fold = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.4], [1, 0], 'clamp'),
  }));

  return (
    <Animated.View style={[styles.scene, { width: pageWidth * 2, height }, scene]}>
      <Animated.View style={[styles.flipPage, styles.rightPage, { left: pageWidth, width: pageWidth, height }, page]}>
        <HalfSpread uri={planner.spreadUri} side="right" pageWidth={pageWidth} height={height} />
      </Animated.View>
      <Animated.View style={[styles.flipFold, { left: pageWidth - 6, height }, fold]} pointerEvents="none" />
      <Animated.View
        style={[styles.flipPage, styles.leftPage, styles.leaf, { width: pageWidth, height }, leaf]}
        pointerEvents="none"
      >
        <HalfSpread uri={planner.spreadUri} side="left" pageWidth={pageWidth} height={height} />
      </Animated.View>
      <Animated.View
        style={[styles.flipCover, { left: pageWidth }, cover]}
        pointerEvents={shut ? 'auto' : 'none'}
      >
        <Pressable accessibilityRole="button" accessibilityLabel={t().planner.open(planner.title)} onPress={onOpen}>
          <PlannerCover planner={planner} width={coverWidth} />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

// One page of the open planner: its half of the intro photo, or blank paper.
function HalfSpread({ uri, side, pageWidth, height }: { uri?: string; side: 'left' | 'right'; pageWidth: number; height: number }) {
  if (!uri) return null;
  return (
    <Image
      source={{ uri }}
      style={{ position: 'absolute', top: 0, left: side === 'left' ? 0 : -pageWidth, width: pageWidth * 2, height }}
      contentFit="cover"
    />
  );
}

// The gutter: shade falling into the middle from both pages, and the crease.
function Fold({ height, pageWidth }: { height: number; pageWidth: number }) {
  const reach = Math.round(pageWidth * 0.14);
  return (
    <Svg
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { left: pageWidth - reach, width: reach * 2 }]}
      width={reach * 2}
      height={height}
    >
      <Defs>
        <LinearGradient id="gutter" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000000" stopOpacity={0} />
          <Stop offset="0.42" stopColor="#000000" stopOpacity={0.1} />
          <Stop offset="0.5" stopColor="#000000" stopOpacity={0.28} />
          <Stop offset="0.53" stopColor="#FFFFFF" stopOpacity={0.12} />
          <Stop offset="0.6" stopColor="#000000" stopOpacity={0.08} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={reach * 2} height={height} fill="url(#gutter)" />
    </Svg>
  );
}

const styles = StyleSheet.create({
  cover: {
    borderTopRightRadius: 7,
    borderBottomRightRadius: 7,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  coverTitle: {
    fontFamily: fonts.serifBold,
  },
  spread: {
    flexDirection: 'row',
    alignSelf: 'center',
    shadowColor: '#1F2422',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
  },
  scene: {
    alignSelf: 'center',
    shadowColor: '#1F2422',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
  },
  flipPage: {
    position: 'absolute',
    top: 0,
    overflow: 'hidden',
    backgroundColor: ENDPAPER,
  },
  leaf: {
    left: 0,
    transformOrigin: 'right center',
  },
  flipFold: {
    position: 'absolute',
    top: 0,
    width: 12,
    backgroundColor: 'rgba(0,0,0,0.07)',
  },
  flipCover: {
    position: 'absolute',
    top: 0,
    transformOrigin: 'left center',
  },
  photo: {
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: ENDPAPER,
  },
  page: {
    backgroundColor: ENDPAPER,
  },
  // The paper a shade darker while the photo loads, so the light shows on it.
  dim: {
    backgroundColor: 'rgba(60, 45, 20, 0.08)',
  },
  leftPage: {
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
  },
  rightPage: {
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  empty: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 24,
  },
  emptyText: {
    fontFamily: fonts.sansStrong,
    fontSize: 14,
    color: '#5B564E',
    textAlign: 'center',
  },
});
