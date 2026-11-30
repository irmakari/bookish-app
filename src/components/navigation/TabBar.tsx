import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { router } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName, Text } from '@/components/ui';
import { tapFeedback } from '@/lib/haptics';
import { colors, contentColumn, radii, sizes, spacing, themed } from '@/theme';

const tabs: Record<string, { icon: IconName; label: string }> = {
  index: { icon: 'shelf', label: 'Raf' },
  feed: { icon: 'feed', label: 'Akış' },
  discover: { icon: 'compass', label: 'Keşfet' },
  profile: { icon: 'profile', label: 'Profil' },
};

// Adding a book is the one thing the app is for, so it sits in the middle of
// the bar as a round button that opens the ways to add one.
const ADD_AFTER = 'feed';

export function TabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, spacing.sm) }]}>
      <View style={[contentColumn, styles.items]}>
        {state.routes.map((route, index) => {
          const tab = tabs[route.name];
          if (!tab) return null;
          const focused = state.index === index;
          const tint = focused ? 'text' : 'textMuted';

          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
          };

          return (
            <Fragment key={route.key}>
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={tab.label}
                onPress={onPress}
                style={styles.item}
              >
                <Icon name={tab.icon} size={22} color={tint} strokeWidth={focused ? 1.75 : 1.5} />
                <Text variant="caption" color={tint} maxFontSizeMultiplier={1.1}>
                  {tab.label}
                </Text>
              </Pressable>
              {route.name === ADD_AFTER ? (
                <View style={styles.item}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Kitap ekle"
                    onPress={() => {
                      tapFeedback();
                      router.push('/add');
                    }}
                    style={({ pressed }) => [styles.add, pressed && styles.addPressed]}
                  >
                    <Icon name="plus" size={24} color="textOnAccent" strokeWidth={2} />
                  </Pressable>
                </View>
              ) : null}
            </Fragment>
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
