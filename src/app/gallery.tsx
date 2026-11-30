import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, IconButton, Screen, Sheet, Text } from '@/components/ui';
import { allSessions, daysOfMonth, monthNames, TODAY, YEAR } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { MonthPainting } from '@/features/year/MonthPainting';
import { PaintingWall, type WallMonth } from '@/features/year/PaintingWall';
import { spacing, themed } from '@/theme';

const THIS_MONTH = Number(TODAY.slice(5, 7)) - 1;

// Every month's painting for a year on one wall, as far as each was painted.
export default function GalleryScreen() {
  useLibrary();
  const [year, setYear] = useState(YEAR);
  const [month, setMonth] = useState(THIS_MONTH);
  const [open, setOpen] = useState(false);
  // The wall goes back as far as the reading does.
  const firstYear = Number(allSessions()[0]?.date.slice(0, 4) ?? YEAR);

  const months: WallMonth[] = monthNames.map((_, index) => {
    const days = daysOfMonth(year, index);
    return {
      month: index,
      days: days.length,
      painted: days.filter((day) => day.sessions.length > 0).length,
      future: year === YEAR && index > THIS_MONTH,
      current: year === YEAR && index === THIS_MONTH,
    };
  });
  const finished = months.filter((entry) => entry.painted === entry.days).length;

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="eyebrow" color="textSecondary">
            Tablo koleksiyonu
          </Text>
          <Text variant="display" accessibilityRole="header">
            {year}
          </Text>
          <Text variant="small" color="textSecondary">
            {finished > 0
              ? `${months.length} tablodan ${finished} tanesi tamamlandı.`
              : 'Bir ayı her gün okursan tablosu tamamlanır.'}
          </Text>
        </View>
        {firstYear < YEAR ? (
          <View style={styles.arrows}>
            {year > firstYear ? (
              <IconButton icon="chevronLeft" label="Önceki yıl" onPress={() => setYear(year - 1)} />
            ) : null}
            {year < YEAR ? (
              <IconButton icon="chevronRight" label="Sonraki yıl" onPress={() => setYear(year + 1)} />
            ) : null}
          </View>
        ) : null}
      </View>

      <PaintingWall
        year={year}
        months={months}
        onOpen={(picked) => {
          setMonth(picked);
          setOpen(true);
        }}
      />

      <Sheet visible={open} onClose={() => setOpen(false)}>
        <MonthPainting year={year} month={month} />
      </Sheet>
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginTop: -spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  arrows: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
}));
