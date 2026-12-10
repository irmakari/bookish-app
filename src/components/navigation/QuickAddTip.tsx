import { Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Text } from '@/components/ui';
import { t } from '@/i18n';
import { colors, radii, spacing, themed } from '@/theme';

import { dismissQuickAddHint, useQuickAddHint } from './quickAddHint';

// A small bubble pointing down at the round add button, saying it can be
// held. Gone for good once the button is used or the bubble is tapped.
export function QuickAddTip() {
  const showing = useQuickAddHint();
  if (!showing) return null;
  return (
    <Animated.View entering={FadeIn.delay(600)} exiting={FadeOut.duration(150)} style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t().tabs.quickTip}
        onPress={dismissQuickAddHint}
        style={({ pressed }) => [styles.bubble, pressed && styles.pressed]}
      >
        <Text variant="label" color="textOnAccent">
          {t().tabs.quickTip}
        </Text>
      </Pressable>
      <View style={styles.tail} />
    </Animated.View>
  );
}

const styles = themed(() => ({
  wrap: {
    alignSelf: 'center',
    alignItems: 'center',
  },
  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    shadowColor: colors.shadow,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  pressed: {
    opacity: 0.8,
  },
  // A small square turned on its corner, half hidden under the bubble.
  tail: {
    width: 10,
    height: 10,
    marginTop: -5,
    backgroundColor: colors.accent,
    transform: [{ rotate: '45deg' }],
  },
}));
