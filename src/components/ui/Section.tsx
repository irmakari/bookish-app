import type { ReactNode } from 'react';
import { Pressable, type StyleProp, View, type ViewStyle } from 'react-native';

import { spacing, themed } from '@/theme';

import { Text } from './Text';

type SectionHeaderProps = {
  title: string;
  // One quiet line under the title: where the list comes from.
  subtitle?: string;
  // A short fact at the right, such as a count ("3 pul").
  note?: string;
  // A small link at the right, such as "Not yaz" or "Tümü". Wins over note.
  action?: { label: string; onPress: () => void };
  // Anything else at the right, after the action (arrows for a carousel).
  trailing?: ReactNode;
};

// The title over a block of a page. Every section uses this one size, in
// sentence case; small capitals belong to the page header and card kickers.
export function SectionHeader({ title, subtitle, note, action, trailing }: SectionHeaderProps) {
  return (
    <View style={styles.head}>
      <View style={styles.title}>
        <Text variant="subheading" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" color="textSecondary">
            {subtitle}
          </Text>
        ) : null}
      </View>
      {action || trailing ? (
        <View style={styles.end}>
          {action ? (
            <Pressable
              accessibilityRole="button"
              onPress={action.onPress}
              hitSlop={spacing.sm}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <Text variant="label" color="accent">
                {action.label}
              </Text>
            </Pressable>
          ) : null}
          {trailing}
        </View>
      ) : note ? (
        <Text variant="label" color="textSecondary">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

type SectionProps = SectionHeaderProps & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
};

// A titled block of a page: the header, then its content at a fixed gap.
export function Section({ children, style, ...header }: SectionProps) {
  return (
    <View style={[styles.section, style]}>
      <SectionHeader {...header} />
      {children}
    </View>
  );
}

const styles = themed(() => ({
  section: {
    gap: spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  title: {
    flexShrink: 1,
    gap: 2,
  },
  end: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.6,
  },
}));
