import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { monthNames } from '@/data/readingLog';
import { tapFeedback } from '@/lib/haptics';
import { colors, spacing, themed } from '@/theme';

import { PaintingCanvas, smallPaintingHeight } from './MonthPainting';
import { usePaintings } from './paintingChoice';
import { t } from '@/i18n';

const COLUMNS = 3;
const GAP = spacing.md;

export type WallMonth = {
  month: number;
  days: number;
  painted: number;
  // Still to come: its painting stays a secret until then.
  future: boolean;
  current: boolean;
};

type PaintingWallProps = {
  year: number;
  months: WallMonth[];
  onOpen: (month: number) => void;
};

// A year of paintings hung three across: each month as far as it was
// painted, and an empty hook for the months that have not come yet.
export function PaintingWall({ year, months, onOpen }: PaintingWallProps) {
  const [width, setWidth] = useState(0);
  const paintingOf = usePaintings();
  const tile = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS);

  return (
    <View style={styles.wall} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {(width > 0 ? months : []).map((entry) => {
        const name = monthNames[entry.month];
        const painting = paintingOf(year, entry.month);
        const complete = entry.painted === entry.days;

        if (entry.future) {
          return (
            <View key={entry.month} style={[styles.tile, { width: tile }]}>
              <View style={[styles.hook, { height: smallPaintingHeight(tile, painting) }]}>
                <Text variant="hand" color="textMuted">
                  ?
                </Text>
              </View>
              <Text variant="caption" color="textMuted">
                {name}
              </Text>
            </View>
          );
        }

        return (
          <Pressable
            key={entry.month}
            accessibilityRole="button"
            accessibilityLabel={t().painting.a11y(name, entry.painted, entry.days)}
            onPress={() => {
              tapFeedback();
              onOpen(entry.month);
            }}
            style={({ pressed }) => [styles.tile, { width: tile }, pressed && styles.pressed]}
          >
            <PaintingCanvas
              painting={painting}
              days={entry.days}
              painted={entry.painted}
              width={tile}
              small
              label=""
            />
            <View style={styles.caption}>
              <Text variant="caption" color={entry.current ? 'text' : 'textSecondary'}>
                {name}
              </Text>
              <Text variant="caption" color={complete ? 'accent' : 'textMuted'}>
                {complete ? t().art.done : `${entry.painted}/${entry.days}`}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = themed(() => ({
  wall: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: GAP,
    rowGap: spacing.xl,
  },
  tile: {
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.7,
  },
  caption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  hook: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderRadius: 3,
    borderColor: colors.borderStrong,
  },
}));
