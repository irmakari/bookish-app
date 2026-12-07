import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Text } from '@/components/ui';
import { type ReadingMood, readingMoods } from '@/data/readingMoods';
import { isDarkTheme, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Each mood keeps its own colour wherever it shows, whatever else was
// picked. The six, in the order of `readingMoods`, are a set checked for
// colour-blind readers as neighbours round the ring, the last next to the
// first; the dark steps are the same hues for the dark themes.
const light: Record<ReadingMood, string> = {
  merakli: '#257de0',
  huzurlu: '#f47230',
  duygulandim: '#00b894',
  heyecanli: '#f2a600',
  dusunceli: '#ee7fac',
  sikildim: '#008a17',
};
const dark: Record<ReadingMood, string> = {
  merakli: '#338ced',
  huzurlu: '#e76624',
  duygulandim: '#00a888',
  heyecanli: '#d28e05',
  dusunceli: '#e24d8b',
  sikildim: '#0aac23',
};

const SIZE = 132;
const STROKE = 18;
const RADIUS = (SIZE - STROKE) / 2;
const ROUND = 2 * Math.PI * RADIUS;
// The page shows between two pieces of the ring.
const GAP = 2;

// How the readings felt, as a ring: each mood its share of the readings
// where one was picked, the number of them in the middle, and the names
// with how often beside it, so no mood is told by its colour alone.
export function MoodRing({ moods, format }: { moods: { mood: ReadingMood; label: string; count: number }[]; format: (n: number) => string }) {
  const palette = isDarkTheme() ? dark : light;
  // Always round the ring in the same order, so a mood keeps its place.
  const shown = readingMoods
    .map((each) => moods.find((mood) => mood.mood === each.mood))
    .filter((mood): mood is { mood: ReadingMood; label: string; count: number } => !!mood && mood.count > 0);
  const total = shown.reduce((sum, mood) => sum + mood.count, 0);
  if (!total) return null;

  // Each piece starts where the ones before it end.
  const pieces = shown.map((mood, index) => ({
    mood: mood.mood,
    start: (shown.slice(0, index).reduce((sum, each) => sum + each.count, 0) / total) * ROUND,
    length: (mood.count / total) * ROUND,
  }));

  return (
    <View style={styles.root}>
      <View
        style={styles.ring}
        accessible
        accessibilityLabel={shown.map((mood) => `${mood.label}: ${format(mood.count)}`).join(', ')}
      >
        <Svg width={SIZE} height={SIZE}>
          {pieces.map((piece) => (
            <Circle
              key={piece.mood}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={palette[piece.mood]}
              strokeWidth={STROKE}
              // One mood alone is the whole ring, with no gap to leave.
              strokeDasharray={pieces.length > 1 ? [Math.max(0, piece.length - GAP), ROUND] : undefined}
              strokeDashoffset={-piece.start}
              // From the top, clockwise.
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          ))}
        </Svg>
        <View style={styles.middle} pointerEvents="none">
          <Text variant="subheading">{total}</Text>
          <Text variant="caption" color="textSecondary">
            {t().stats.readings}
          </Text>
        </View>
      </View>

      <View style={styles.legend}>
        {shown.map((mood) => (
          <View key={mood.mood} style={styles.entry}>
            <View style={[styles.swatch, { backgroundColor: palette[mood.mood] }]} />
            <Text variant="label" numberOfLines={1} style={styles.name}>
              {mood.label}
            </Text>
            <Text variant="caption" color="textSecondary">
              {format(mood.count)}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = themed(() => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  ring: {
    width: SIZE,
    height: SIZE,
  },
  middle: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: {
    flex: 1,
    gap: spacing.sm,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  name: {
    flex: 1,
  },
}));
