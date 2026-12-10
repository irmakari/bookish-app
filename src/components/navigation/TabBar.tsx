import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useMemo, useState, useSyncExternalStore } from 'react';
import { type AccessibilityActionEvent, Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon, type IconName, Text } from '@/components/ui';
import { QUICK_ADD } from '@/features/book/quickAdd';
import { slideFeedback, tapFeedback } from '@/lib/haptics';
import { colors, contentColumn, radii, sizes, spacing, themed } from '@/theme';
import { t } from '@/i18n';

import { pointedAt, QuickAddArc, QuickAddScrim } from './QuickAddArc';
import { dismissQuickAddHint } from './quickAddHint';

// The bar's height as last drawn, for what floats just above it (the
// reading pill, which cannot live inside the bar: iOS gives no touches to
// what hangs outside its parent).
let barHeight = 0;
const heightListeners = new Set<() => void>();
function setBarHeight(height: number) {
  if (height === barHeight) return;
  barHeight = height;
  heightListeners.forEach((listener) => listener());
}
export function useTabBarHeight() {
  return useSyncExternalStore(
    (listener) => {
      heightListeners.add(listener);
      return () => heightListeners.delete(listener);
    },
    () => barHeight,
  );
}

// Whether the quick-add arc is open, for what floats over the bar (the
// reading pill steps aside while the screen is dimmed).
let arcShown = false;
const arcListeners = new Set<() => void>();
function setArcShown(shown: boolean) {
  if (shown === arcShown) return;
  arcShown = shown;
  arcListeners.forEach((listener) => listener());
}
export function useQuickAddOpen() {
  return useSyncExternalStore(
    (listener) => {
      arcListeners.add(listener);
      return () => arcListeners.delete(listener);
    },
    () => arcShown,
  );
}

const tabs: Record<string, { icon: IconName; label: () => string }> = {
  index: { icon: 'shelf', label: () => t().tabs.shelf },
  feed: { icon: 'feed', label: () => t().tabs.feed },
  clubs: { icon: 'club', label: () => t().tabs.clubs },
  profile: { icon: 'profile', label: () => t().tabs.profile },
};

// Adding a book is the one thing the app is for, so its tab sits in the
// middle of the bar as a round button instead of an icon and a label.
const ADD = 'add';

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}
    >
      <View style={[contentColumn, styles.items]}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };

          if (route.name === ADD) {
            return (
              <View key={route.key} style={[styles.item, styles.addItem]}>
                <AddButton focused={focused} routeKey={route.key} navigation={navigation} />
              </View>
            );
          }

          const tab = tabs[route.name];
          if (!tab) return null;
          const tint = focused ? 'text' : 'textMuted';
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={tab.label()}
              onPress={onPress}
              style={styles.item}
            >
              <Icon name={tab.icon} size={22} color={tint} strokeWidth={focused ? 1.75 : 1.5} />
              <Text variant="caption" color={tint} maxFontSizeMultiplier={1.1}>
                {tab.label()}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

// Hold hands the arc its time to open; a tap must end before that.
const HOLD = 280;

// Tapped, it opens the add tab. Held, the quick-add arc fans out over it,
// and letting go over a way opens that way.
type AddButtonProps = { focused: boolean; routeKey: string; navigation: BottomTabBarProps['navigation'] };

function AddButton({ focused, routeKey, navigation }: AddButtonProps) {
  const words = t().tabs;
  const open = useSharedValue(0);
  const pointed = useSharedValue(-1);
  const pressed = useSharedValue(0);
  const [label, setLabel] = useState<string | null>(null);

  // Opens the add tab, as any tab opens.
  const tap = useMemo(
    () => () => {
      dismissQuickAddHint();
      tapFeedback();
      const event = navigation.emit({ type: 'tabPress', target: routeKey, canPreventDefault: true });
      if (!event.defaultPrevented) navigation.navigate(ADD);
    },
    [navigation, routeKey],
  );

  // The gesture is built once: built again on every draw (a new label, the
  // pill stepping aside), it would be handed over mid-hold and the arc
  // would jolt.
  const gesture = useMemo(() => {
    const onHold = () => {
      dismissQuickAddHint();
      setArcShown(true);
      setLabel(null);
      tapFeedback();
    };
    const onPoint = (index: number) => {
      const action = QUICK_ADD[index];
      setLabel(action ? t().tabs.quick[action.labelKey] : null);
      if (action) slideFeedback();
    };
    const onRelease = (index: number) => {
      const action = QUICK_ADD[index];
      // On the next frame, once the arc has started closing.
      if (action) requestAnimationFrame(action.run);
    };
    const onClosed = () => setArcShown(false);
    const count = QUICK_ADD.length;

    return Gesture.Exclusive(
      Gesture.Pan()
        .activateAfterLongPress(HOLD)
        .onStart(() => {
          pointed.set(-1);
          open.set(withSpring(1, { damping: 16, stiffness: 180 }));
          scheduleOnRN(onHold);
        })
        .onUpdate((event) => {
          const index = pointedAt(event.translationX, event.translationY, count);
          if (index !== pointed.get()) {
            pointed.set(index);
            scheduleOnRN(onPoint, index);
          }
        })
        .onEnd((_event, success) => {
          // Cancelled (a call coming in, say) is let go over nothing.
          if (success) scheduleOnRN(onRelease, pointed.get());
        })
        .onFinalize(() => {
          pressed.set(0);
          open.set(withTiming(0, { duration: 180 }));
          pointed.set(-1);
          scheduleOnRN(onClosed);
        }),
      Gesture.Tap()
        .maxDuration(HOLD - 10)
        .onBegin(() => pressed.set(1))
        .onFinalize(() => pressed.set(0))
        .onEnd((_event, success) => {
          if (success) scheduleOnRN(tap);
        }),
    );
  }, [tap, open, pointed, pressed]);

  const accent = colors.accent;
  const accentPressed = colors.accentPressed;
  const lit = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(Math.min(Math.max(pressed.get(), open.get(), focused ? 1 : 0), 1), [0, 1], [accent, accentPressed]),
  }));

  // A screen reader cannot hold and drag, so every way is also one of the
  // button's actions.
  const onAction = (event: AccessibilityActionEvent) => {
    const name = event.nativeEvent.actionName;
    if (name === 'activate') return tap();
    const action = QUICK_ADD.find((one) => one.key === name);
    if (!action) return;
    dismissQuickAddHint();
    action.run();
  };

  return (
    <>
      <QuickAddScrim open={open} />
      <GestureDetector gesture={gesture}>
        <Animated.View
          accessible
          accessibilityRole="tab"
          accessibilityState={{ selected: focused }}
          accessibilityLabel={words.addBook}
          accessibilityHint={words.quickHint}
          accessibilityActions={[
            { name: 'activate' },
            ...QUICK_ADD.map((action) => ({ name: action.key, label: words.quick[action.labelKey] })),
          ]}
          onAccessibilityAction={onAction}
          style={[styles.add, lit]}
        >
          <Icon name="plus" size={24} color="textOnAccent" strokeWidth={2} />
        </Animated.View>
      </GestureDetector>
      <QuickAddArc icons={QUICK_ADD.map((action) => action.icon)} open={open} pointed={pointed} label={label} />
    </>
  );
}

const styles = themed(() => ({
  bar: {
    paddingTop: spacing.md,
    // The page's own cream, so the bar reads as the end of the page; the
    // hairline marks where it starts.
    backgroundColor: colors.background,
    borderTopWidth: sizes.hairline,
    borderTopColor: colors.border,
  },
  items: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  item: {
    flex: 1,
    minHeight: sizes.touch,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  // Above the other tabs, so the dimming it spreads covers them too.
  addItem: {
    zIndex: 1,
  },
  add: {
    width: sizes.control,
    height: sizes.control,
    marginVertical: -3,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
