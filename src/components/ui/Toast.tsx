import { useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import { FullWindowOverlay } from 'react-native-screens';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radii, spacing, themed } from '@/theme';

import { Text } from './Text';

// One short message at a time, near the bottom, gone after a moment.
let message: { id: number; text: string } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export function showToast(text: string) {
  message = { id: Date.now(), text };
  listeners.forEach((listener) => listener());
  clearTimeout(timer);
  timer = setTimeout(() => {
    message = null;
    listeners.forEach((listener) => listener());
  }, 2600);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function ToastHost() {
  const current = useSyncExternalStore(subscribe, () => message);
  const insets = useSafeAreaInsets();
  if (!current) return null;
  const toast = (
    <View pointerEvents="none" style={[styles.wrap, { bottom: insets.bottom + 96 }]}>
      <Animated.View key={current.id} entering={FadeInDown.duration(200)} exiting={FadeOutDown} style={styles.toast}>
        <Text variant="label" color="textOnAccent" align="center">
          {current.text}
        </Text>
      </Animated.View>
    </View>
  );
  // On iOS a modal screen sits above the app's root; this window sits above both.
  return Platform.OS === 'ios' ? <FullWindowOverlay>{toast}</FullWindowOverlay> : toast;
}

const styles = themed(() => ({
  wrap: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    alignItems: 'center',
  },
  toast: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    shadowColor: colors.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
}));
