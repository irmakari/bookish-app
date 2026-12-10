import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useSyncExternalStore } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName, Text } from '@/components/ui';
import { tapFeedback } from '@/lib/haptics';
import { colors, contentColumn, radii, sizes, spacing, themed } from '@/theme';
import { t } from '@/i18n';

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
              <View key={route.key} style={styles.item}>
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={t().tabs.addBook}
                  onPress={() => {
                    tapFeedback();
                    onPress();
                  }}
                  style={({ pressed }) => [styles.add, (pressed || focused) && styles.addPressed]}
                >
                  <Icon name="plus" size={24} color="textOnAccent" strokeWidth={2} />
                </Pressable>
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
  add: {
    width: sizes.control,
    height: sizes.control,
    marginVertical: -3,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPressed: {
    backgroundColor: colors.accentPressed,
  },
}));
