import { router } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Animated, Dimensions, Easing, Platform, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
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
// changes (a tab by tabSlide, a section by SectionSlide); nothing follows the
// finger, so the text never wobbles.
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

// One slide for both kinds of turn: a tab's, and a section's inside a page.
const SLIDE = { duration: 260, easing: Easing.out(Easing.cubic) };

type Leaving = {
  index: number;
  // 1 when the next section lies to the right, -1 to the left.
  step: 1 | -1;
  top: number;
  slide: Animated.Value;
};

type SectionSlideProps = {
  // Which of the page's sections is showing.
  index: number;
  // How far the page was scrolled when the section was left, on a page that
  // goes back to its top for the next one: the old section slides away from
  // where it stood, not from its top.
  leftAt?: number;
  style?: StyleProp<ViewStyle>;
  // Draws the section at a place in the row: the one showing and, for a
  // moment, the one on its way out.
  children: (index: number) => ReactNode;
};

// A page's own sections change the way its tab does: the next one slides in
// from the side it lies on while the last one slides out the other way. Goes
// around what is under the page's bar, which stays where it is.
export function SectionSlide({ index, leftAt = 0, style, children }: SectionSlideProps) {
  const [shown, setShown] = useState<{ index: number; leaving: Leaving | null }>({ index, leaving: null });
  if (shown.index !== index) {
    setShown({
      index,
      leaving: {
        index: shown.index,
        step: index > shown.index ? 1 : -1,
        top: -leftAt,
        // A new one each turn, so the very first frame is already off to the side.
        slide: new Animated.Value(0),
      },
    });
  }

  const { leaving } = shown;
  useEffect(() => {
    if (!leaving) return;
    const run = Animated.timing(leaving.slide, { toValue: 1, ...SLIDE, useNativeDriver: Platform.OS !== 'web' });
    run.start(({ finished }) => {
      if (finished) setShown((now) => (now.leaving === leaving ? { ...now, leaving: null } : now));
    });
    return () => run.stop();
  }, [leaving]);

  const width = Dimensions.get('window').width;
  const from = (start: number, end: number) =>
    leaving && { transform: [{ translateX: leaving.slide.interpolate({ inputRange: [0, 1], outputRange: [start, end] }) }] };

  return (
    // Both lie in the same place, one over the other, so the page stays as
    // tall as the taller of the two until the old one is gone.
    <View style={styles.sections}>
      {leaving ? (
        <Animated.View
          key={leaving.index}
          pointerEvents="none"
          style={[style, styles.section, { top: leaving.top }, from(0, -leaving.step * width)]}
        >
          {children(leaving.index)}
        </Animated.View>
      ) : null}
      <Animated.View key={index} style={[style, styles.section, leaving && styles.over, from((leaving?.step ?? 0) * width, 0)]}>
        {children(index)}
      </Animated.View>
    </View>
  );
}

// Changing tabs slides the whole page in from the side it lies on, as wide as
// the screen, rather than fading in place.
export const tabSlide = {
  transitionSpec: {
    animation: 'timing' as const,
    config: SLIDE,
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
  sections: { flexDirection: 'row', alignItems: 'flex-start' },
  section: { width: '100%', flexShrink: 0 },
  over: { marginLeft: '-100%' },
});
