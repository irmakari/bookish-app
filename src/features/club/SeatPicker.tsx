import { View } from 'react-native';

import { Chip } from '@/components/ui';
import { SEAT_OPTIONS } from '@/features/club/clubStore';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// How many readers a club takes. A limit under the readers already in it is
// left out: the owner would only lock the door on themselves.
export function SeatPicker({ value, onChange, least = 1 }: { value: number; onChange: (seats: number) => void; least?: number }) {
  const options = SEAT_OPTIONS.filter((n) => n >= least);
  return (
    <View style={styles.chips}>
      {options.map((n) => (
        <Chip key={n} label={t().club.seatsOption(n)} selected={value === n} onPress={() => onChange(n)} />
      ))}
    </View>
  );
}

const styles = themed(() => ({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
