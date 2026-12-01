import { ActivityIndicator, Pressable, type PressableProps, type StyleProp, View, type ViewStyle } from 'react-native';

import { type ColorName, colors, spacing, themed } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

// `hero` is the primary action on the home page's opening block.
// `danger` confirms something that cannot be undone.
type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'hero' | 'danger';

type ButtonProps = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  variant?: ButtonVariant;
  // `sm` for an action inside a card or beside other content.
  size?: 'md' | 'sm';
  // A small glyph before the label.
  icon?: IconName;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

const labelColor: Record<ButtonVariant, ColorName> = {
  primary: 'textOnAccent',
  secondary: 'text',
  quiet: 'textSecondary',
  hero: 'heroActionText',
  danger: 'textOnAccent',
};

// Buttons fill the width of their container. Wrap one in a row or give it
// `alignSelf` to size it to its label. A soft rounded rectangle rather than a
// capsule, at a height that sits with the text around it instead of over it.
export function Button({
  label,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const inactive = disabled || loading;
  const tint = labelColor[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: loading }}
      disabled={inactive}
      {...rest}
      style={({ pressed }) => [
        styles.base,
        size === 'sm' ? styles.sm : styles.md,
        styles[variant],
        pressed && pressedStyles[variant],
        disabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[tint]} />
      ) : (
        <View style={styles.inner}>
          {icon ? <Icon name={icon} size={size === 'sm' ? 15 : 17} color={tint} strokeWidth={1.8} /> : null}
          <Text variant={size === 'sm' ? 'label' : 'button'} color={tint} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = themed(() => ({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  md: {
    minHeight: 46,
    paddingHorizontal: spacing.lg,
    borderRadius: 14,
  },
  sm: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: 10,
  },
  inner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
  },
  primary: {
    backgroundColor: colors.accent,
  },
  secondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quiet: {
    minHeight: 40,
  },
  hero: {
    backgroundColor: colors.heroAction,
  },
  danger: {
    backgroundColor: colors.danger,
  },
  disabled: {
    opacity: 0.35,
  },
}));

const pressedStyles = themed(() => ({
  primary: {
    backgroundColor: colors.accentPressed,
  },
  secondary: {
    backgroundColor: colors.surfacePressed,
  },
  quiet: {
    opacity: 0.6,
  },
  hero: {
    opacity: 0.85,
  },
  danger: {
    opacity: 0.85,
  },
}));
