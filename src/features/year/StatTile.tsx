import { View } from 'react-native';

import { Text } from '@/components/ui';
import { colors, radii, spacing, themed } from '@/theme';

// One number and what it counts, in a small paper tile.
export function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.tile}>
      <Text variant="heading" numberOfLines={1}>
        {value}
      </Text>
      <Text variant="caption" color="textSecondary" numberOfLines={2}>
        {label}
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  tile: {
    flex: 1,
    gap: 2,
    padding: spacing.lg,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
}));
