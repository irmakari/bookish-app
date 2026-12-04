import { View } from 'react-native';

import { Chip, Text } from '@/components/ui';
import { type ReadingMood, readingMoods } from '@/data/readingMoods';
import { tapFeedback } from '@/lib/haptics';
import { spacing, themed } from '@/theme';

// One optional word for how a reading felt. Tapping the picked one again
// clears it; nothing picked is a reading like any other.
export function MoodPicker({ value, onChange }: { value: ReadingMood | null; onChange: (mood: ReadingMood | null) => void }) {
  return (
    <View style={styles.root}>
      <Text variant="label" color="textSecondary">
        Nasıldı? İstersen seç
      </Text>
      <View style={styles.chips}>
        {readingMoods.map((each) => (
          <Chip
            key={each.mood}
            label={each.label}
            selected={value === each.mood}
            onPress={() => {
              tapFeedback();
              onChange(value === each.mood ? null : each.mood);
            }}
          />
        ))}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
