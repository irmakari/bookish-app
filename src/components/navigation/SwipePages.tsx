import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

// The main tabs in the order they stand in the tab bar, left to right (the
// add button in the middle is not a page and is passed over).
const TABS = [
  { name: 'index', href: '/' },
  { name: 'feed', href: '/feed' },
  { name: 'clubs', href: '/clubs' },
  { name: 'profile', href: '/profile' },
] as const;

export type TabName = (typeof TABS)[number]['name'];

// How far, or how fast, a sideways swipe must go to turn the page.
const DISTANCE = 60;
const SPEED = 600;

type Props = {
  tab: TabName;
  // The page's own sections (Tümü / Takip / …), if it has any: a swipe goes
  // through them first, and on to the next tab only from the last one.
  pages?: { count: number; index: number; onChange: (index: number) => void };
  // Off while something on the page is dragged sideways itself.
  enabled?: boolean;
  children: ReactNode;
};

// Swiping sideways anywhere on a main tab goes to the section or tab next to
// it, the way a social app's tabs do. The page moves as a whole when it
// changes; nothing follows the finger, so the text never wobbles.
export function SwipePages({ tab, pages, enabled = true, children }: Props) {
  const turn = (dx: number, vx: number) => {
    const step = dx < -DISTANCE || vx < -SPEED ? 1 : dx > DISTANCE || vx > SPEED ? -1 : 0;
    if (!step) return;
    if (pages) {
      const next = pages.index + step;
      if (next >= 0 && next < pages.count) {
        pages.onChange(next);
        return;
      }
    }
    const here = TABS.findIndex((item) => item.name === tab);
    const to = TABS[here + step];
    if (to) router.navigate(to.href);
  };

  const pan = Gesture.Pan()
    .enabled(enabled)
    .runOnJS(true)
    // Sideways only: a drag that starts up or down is the page scrolling.
    .activeOffsetX([-24, 24])
    .failOffsetY([-14, 14])
    .onEnd((event) => turn(event.translationX, event.velocityX));

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.fill}>{children}</View>
    </GestureDetector>
  );
}

// Changing tabs slides the whole page in from the side it lies on, as wide as
// the screen, rather than fading in place.
export const tabSlide = {
  transitionSpec: {
    animation: 'timing' as const,
    config: { duration: 260, easing: Easing.out(Easing.cubic) },
  },
  sceneStyleInterpolator: ({ current }: { current: { progress: Animated.AnimatedInterpolation<number> } }) => {
    const width = Dimensions.get('window').width;
    return {
      sceneStyle: {
        transform: [
          {
            translateX: current.progress.interpolate({
              inputRange: [-1, 0, 1],
              outputRange: [-width, 0, width],
            }),
          },
        ],
      },
    };
  },
};

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
