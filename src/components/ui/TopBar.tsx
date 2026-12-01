import type { ReactNode } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';

import { sizes, spacing, themed } from '@/theme';

import { BackButton } from './BackButton';
import { Text } from './Text';

type TopBarProps = {
  title?: string;
  subtitle?: string;
  // Defaults to a back chevron. Pass an IconButton (close) for modals.
  left?: ReactNode;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

// The slim bar on full-screen tasks (writing a post, a chat, a quote card):
// back or close on the left, a centred title, an optional action on the
// right. Pages people browse use PageHeader instead.
export function TopBar({ title, subtitle, left, right, style }: TopBarProps) {
  return (
    <View style={[styles.bar, style]}>
      <View style={styles.side}>{left ?? <BackButton />}</View>
      <View style={styles.middle}>
        {title ? (
          <Text variant="subheading" align="center" numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        ) : null}
        {subtitle ? (
          <Text variant="caption" color="textSecondary" align="center" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <View style={[styles.side, styles.right]}>{right}</View>
    </View>
  );
}

const styles = themed(() => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: sizes.chip,
  },
  side: {
    minWidth: sizes.chip,
  },
  right: {
    alignItems: 'flex-end',
  },
  middle: {
    flex: 1,
  },
}));
