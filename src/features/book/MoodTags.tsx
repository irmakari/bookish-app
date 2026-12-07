import { View } from 'react-native';

import { Text } from '@/components/ui';
import { type ReadingMood, readingMoodLabel } from '@/data/readingMoods';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// How a reading felt, as a small soft tag: on a day of the book's timeline,
// and, with how often, in the summary of every reading of the book.
export function MoodTag({ mood, count }: { mood: ReadingMood; count?: number }) {
  return (
    <View style={styles.tag}>
      <Text variant="caption" color="text">
        {readingMoodLabel[mood]}
      </Text>
      {count && count > 1 ? (
        <Text variant="caption" color="textSecondary">
          {count}
        </Text>
      ) : null}
    </View>
  );
}

// Every mood the reader picked while reading a book, most often first.
export function MoodSummary({ moods, centered = false }: { moods: { mood: ReadingMood; count: number }[]; centered?: boolean }) {
  if (!moods.length) return null;
  return (
    <View style={[styles.summary, centered && styles.centered]}>
      <Text variant="caption" color="textSecondary">
        {t().timeline.felt}
      </Text>
      {moods.map((each) => (
        <MoodTag key={each.mood} mood={each.mood} count={each.count} />
      ))}
    </View>
  );
}

export function MoodTags({ moods }: { moods: ReadingMood[] }) {
  if (!moods.length) return null;
  return (
    <View style={styles.row}>
      {moods.map((mood) => (
        <MoodTag key={mood} mood={mood} />
      ))}
    </View>
  );
}

const styles = themed(() => ({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 2,
  },
  summary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  centered: {
    justifyContent: 'center',
  },
}));
