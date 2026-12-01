import { Pressable, ScrollView, type StyleProp, View, type ViewStyle } from 'react-native';

import { colors, radii, spacing, themed } from '@/theme';

import { Text } from './Text';

export type TabOption<T> = { value: T; label: string };

type TabsProps<T> = {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
};

// Switches what the page shows: quiet words in a row, the open one dark with
// a short mark under it. For picking a value in a form, use Chip instead.
// The row runs to the screen edges and scrolls sideways when it doesn't fit.
export function Tabs<T>({ options, value, onChange, style }: TabsProps<T>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.scroller, style]}
      contentContainerStyle={styles.row}
      accessibilityRole="tablist"
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.label}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            hitSlop={spacing.sm}
            style={({ pressed }) => [styles.tab, pressed && !selected && styles.pressed]}
          >
            <Text variant="label" color={selected ? 'text' : 'textMuted'}>
              {option.label}
            </Text>
            <View style={[styles.mark, selected && styles.markOn]} />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = themed(() => ({
  scroller: {
    // A horizontal scroller would otherwise stretch to fill the page's height.
    flexGrow: 0,
    marginHorizontal: -spacing.screen,
  },
  row: {
    gap: spacing.xl,
    paddingHorizontal: spacing.screen,
  },
  tab: {
    gap: spacing.xs,
    alignItems: 'center',
  },
  mark: {
    width: 16,
    height: 2,
    borderRadius: radii.pill,
  },
  markOn: {
    backgroundColor: colors.text,
  },
  pressed: {
    opacity: 0.6,
  },
}));
