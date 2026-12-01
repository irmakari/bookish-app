import type { ReactNode } from 'react';
import { Pressable, type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { interpolate, interpolateColor, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';

import { colors, spacing, themed, typography } from '@/theme';

import { Text } from './Text';

export type PageHeaderTab = {
  label: string;
  selected: boolean;
  onPress: () => void;
};

type PageHeaderProps = {
  // The small capitals line above the title.
  eyebrow?: string;
  title?: string;
  // Instead of a title: two or more page names side by side. The open one is
  // full size; the others sit smaller and faded and grow when tapped.
  tabs?: PageHeaderTab[];
  subtitle?: ReactNode;
  // Plain icon buttons, at the right of the title line.
  actions?: ReactNode;
  // Anything under the title block that belongs to the header, such as filters.
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

// The one page title every screen uses, so they all line up the same way.
export function PageHeader({ eyebrow, title, tabs, subtitle, actions, children, style }: PageHeaderProps) {
  return (
    <View style={[styles.root, style]}>
      <View style={styles.titleBlock}>
        {eyebrow ? (
          <Text variant="eyebrow" color="textSecondary">
            {eyebrow}
          </Text>
        ) : null}
        <View style={styles.titleRow}>
          {tabs ? (
            <View style={styles.tabs} accessibilityRole="tablist">
              {tabs.map((tab) => (
                <TitleTab key={tab.label} {...tab} />
              ))}
            </View>
          ) : (
            <Text variant="display" accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
          )}
          {actions ? <View style={styles.actions}>{actions}</View> : null}
        </View>
        {typeof subtitle === 'string' ? (
          <Text variant="small" color="textSecondary">
            {subtitle}
          </Text>
        ) : (
          subtitle
        )}
      </View>
      {children}
    </View>
  );
}

const big = typography.display;
const small = typography.heading;

function TitleTab({ label, selected, onPress }: PageHeaderTab) {
  const progress = useDerivedValue(() => withTiming(selected ? 1 : 0, { duration: 240 }));
  const faded = colors.textMuted;
  const full = colors.text;
  const animated = useAnimatedStyle(() => ({
    fontSize: interpolate(progress.value, [0, 1], [small.fontSize, big.fontSize]),
    lineHeight: interpolate(progress.value, [0, 1], [small.lineHeight, big.lineHeight]),
    letterSpacing: interpolate(progress.value, [0, 1], [small.letterSpacing ?? 0, big.letterSpacing ?? 0]),
    color: interpolateColor(progress.value, [0, 1], [faded, full]),
  }));

  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      disabled={selected}
      hitSlop={spacing.sm}
      style={({ pressed }) => pressed && styles.pressed}
    >
      <Animated.Text maxFontSizeMultiplier={1.4} style={[styles.tabText, animated]}>
        {label}
      </Animated.Text>
    </Pressable>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.xl,
  },
  titleBlock: {
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    flexShrink: 1,
  },
  tabs: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.lg,
    flexShrink: 1,
  },
  tabText: {
    fontFamily: big.fontFamily,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
}));
