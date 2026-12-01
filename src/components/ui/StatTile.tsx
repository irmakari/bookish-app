import { type StyleProp, View, type ViewStyle } from 'react-native';

import { colors, radii, spacing, themed } from '@/theme';

import { Text } from './Text';

type StatTileProps = {
  value: string;
  label: string;
  note?: string;
  style?: StyleProp<ViewStyle>;
};

// One number and what it counts, in a white block. Lay two side by side in a
// row (each takes an equal share).
export function StatTile({ value, label, note, style }: StatTileProps) {
  return (
    <View style={[styles.tile, style]}>
      <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="label" color="textSecondary">
        {label}
      </Text>
      {note ? (
        <Text variant="caption" color="textMuted">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  tile: {
    flex: 1,
    gap: 2,
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
}));
