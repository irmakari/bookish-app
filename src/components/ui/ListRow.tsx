import { Children, Fragment, type ReactNode } from 'react';
import { Pressable, type StyleProp, View, type ViewStyle } from 'react-native';

import { colors, radii, spacing, themed } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

type ListRowProps = {
  title: string;
  subtitle?: string;
  // How many lines the subtitle may take before it is cut short.
  subtitleLines?: number;
  // An icon name, or any node such as a book cover or an avatar.
  leading?: IconName | ReactNode;
  // Anything at the right: a value, a switch, a button. Pressable rows
  // without one get a chevron, unless `chevron` is false (rows that act
  // in place, such as a menu item or a choice, rather than open a page).
  trailing?: ReactNode;
  chevron?: boolean;
  // The current choice in a list of options: tinted, with a check.
  selected?: boolean;
  danger?: boolean;
  // Straight on the page instead of inside a ListGroup: no side padding, a
  // hairline underneath.
  bare?: boolean;
  onPress?: () => void;
  // Read instead of the title when the row says more in pictures than words.
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

// One line of a list: settings, books, people. Stack them inside a ListGroup
// for a white block with hairlines, or use them bare on the page.
export function ListRow({
  title,
  subtitle,
  subtitleLines = 2,
  leading,
  trailing,
  chevron = true,
  selected,
  danger = false,
  bare = false,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  style,
}: ListRowProps) {
  const tint = danger ? 'danger' : selected ? 'accent' : 'text';
  const end =
    trailing !== undefined
      ? trailing
      : selected
        ? <Icon name="check" size={18} color="accent" strokeWidth={2} />
        : onPress && chevron && !danger && selected === undefined
          ? <Icon name="chevronRight" size={18} color="textMuted" />
          : null;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={selected !== undefined ? { selected } : undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, bare && styles.bare, selected && styles.selected, pressed && styles.pressed, style]}
    >
      {typeof leading === 'string' ? <Icon name={leading as IconName} size={20} color={tint} /> : leading}
      <View style={styles.text}>
        <Text variant="bodyStrong" color={tint} numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" color="textSecondary" numberOfLines={subtitleLines}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {end}
    </Pressable>
  );
}

// A white block of rows with hairlines between them, under an optional
// small-capitals title (as in Settings).
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.group}>
      {title ? (
        <Text variant="eyebrow" color="textSecondary">
          {title}
        </Text>
      ) : null}
      <View style={styles.card}>
        {Children.toArray(children)
          .filter(Boolean)
          .map((child, index) => (
            <Fragment key={index}>
              {index ? <View style={styles.divider} /> : null}
              {child}
            </Fragment>
          ))}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    minHeight: 56,
  },
  bare: {
    paddingHorizontal: 0,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  selected: {
    backgroundColor: colors.highlight,
  },
  pressed: {
    backgroundColor: colors.surfacePressed,
  },
  group: {
    gap: spacing.sm,
  },
  divider: {
    height: 1,
    marginLeft: spacing.lg,
    backgroundColor: colors.border,
  },
  card: {
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
}));
