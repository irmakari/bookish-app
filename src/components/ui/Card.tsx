import type { ReactNode } from 'react';
import { Pressable, type StyleProp, View, type ViewStyle } from 'react-native';

import { colors, radii, spacing, themed } from '@/theme';

import { Text } from './Text';

type CardProps = {
  children: ReactNode;
  // Cards that hold a full-width photo or their own rows opt out of padding.
  padded?: boolean;
  // Only an outline on the page, for cards that should not lay a pale block
  // over the page colour.
  outline?: boolean;
  // Makes the whole card a button.
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

// The app's one container: a soft white block with a generous corner on the
// warm page. Flat on purpose; depth comes from colour, not shadow.
export function Card({ children, padded = true, outline = false, onPress, accessibilityLabel, style }: CardProps) {
  const look = [styles.card, outline && styles.outline, padded && styles.padded];
  if (!onPress) return <View style={[look, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [look, pressed && styles.pressed, style]}
    >
      {children}
    </Pressable>
  );
}

// The top of a card: a small-capitals kicker over a title, with something at
// the right (a chevron, a percentage, a button).
export function CardHeader({
  kicker,
  title,
  subtitle,
  trailing,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
}) {
  return (
    <View style={styles.head}>
      <View style={styles.headText}>
        {kicker ? (
          <Text variant="eyebrow" color="textSecondary">
            {kicker}
          </Text>
        ) : null}
        <Text variant="heading">{title}</Text>
        {subtitle ? (
          <Text variant="small" color="textSecondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

// A padded card's inner margin, for content that runs to its edges (a
// sideways strip) and has to undo it.
export const CARD_PADDING = spacing.xl - 4;

const styles = themed(() => ({
  card: {
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  outline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.border,
  },
  padded: {
    padding: CARD_PADDING,
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.85,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headText: {
    flexShrink: 1,
    gap: 2,
  },
}));
