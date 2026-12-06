import { View } from 'react-native';

import { Text } from '@/components/ui';
import type { Count } from '@/data/stats';
import { colors, radii, spacing, themed } from '@/theme';
import { locale, t } from '@/i18n';

// Upright bars side by side: pages by day, by month, by week day, by stars.
// The tallest is marked with its number; the rest read against it.
export function Columns({ bars, height = 96, unit = '' }: { bars: Count[]; height?: number; unit?: string }) {
  const top = Math.max(1, ...bars.map((bar) => bar.count));
  const peak = bars.findIndex((bar) => bar.count === top);
  const labelled = bars.some((bar) => bar.label);
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={bars
        .filter((bar) => bar.count > 0 && bar.label)
        .map((bar) => `${bar.label}: ${bar.count}`)
        .join(', ')}
    >
      <View style={[styles.columns, { height: height + 18 }]}>
        {bars.map((bar, index) => (
          <View key={index} style={styles.column}>
            {index === peak && bar.count > 0 ? (
              <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.peak}>
                {bar.count.toLocaleString(locale())}
                {unit}
              </Text>
            ) : null}
            <View
              style={[
                styles.bar,
                {
                  height: bar.count ? Math.max(3, Math.round((bar.count / top) * height)) : 2,
                  backgroundColor: bar.count ? (index === peak ? colors.accent : colors.borderStrong) : colors.border,
                },
              ]}
            />
          </View>
        ))}
      </View>
      {labelled ? (
        <View style={styles.labels}>
          {bars.map((bar, index) => (
            <Text key={index} variant="caption" color="textMuted" align="center" numberOfLines={1} style={styles.label}>
              {bar.label}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

// Named rows with a bar each, longest first: authors, publishers, decades.
// `format` says a count with its unit: "3 kitap", "3 books".
export function Rows({ rows, format = (n) => t().common.books(n) }: { rows: Count[]; format?: (n: number) => string }) {
  const top = Math.max(1, ...rows.map((row) => row.count));
  return (
    <View style={styles.rows}>
      {rows.map((row) => (
        <View key={row.label} style={styles.row} accessibilityLabel={`${row.label}: ${format(row.count)}`}>
          <View style={styles.rowHead}>
            <Text variant="label" numberOfLines={1} style={styles.rowLabel}>
              {row.label}
            </Text>
            <Text variant="caption" color="textSecondary">
              {format(row.count)}
            </Text>
          </View>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${(row.count / top) * 100}%` }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  columns: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  column: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  bar: {
    alignSelf: 'stretch',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  // Wider than its column, so the number is never cut.
  peak: {
    width: 64,
    textAlign: 'center',
    marginBottom: 2,
  },
  labels: {
    flexDirection: 'row',
    gap: 3,
    marginTop: spacing.xs,
  },
  label: {
    flex: 1,
    // Day numbers are wider than a thin column; let them spill.
    overflow: 'visible',
    marginHorizontal: -6,
  },
  rows: {
    gap: spacing.md,
  },
  row: {
    gap: spacing.xs,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  rowLabel: {
    flexShrink: 1,
  },
  track: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
  },
  fill: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
}));
