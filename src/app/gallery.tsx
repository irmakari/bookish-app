import { useState } from 'react';
import { BackButton, IconButton, PageHeader, Screen, Sheet } from '@/components/ui';
import { allSessions, daysOfMonth, monthNames, TODAY, YEAR } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { MonthPainting } from '@/features/year/MonthPainting';
import { PaintingWall, type WallMonth } from '@/features/year/PaintingWall';
import { useToday } from '@/lib/today';
import { spacing, themed } from '@/theme';

// Every month's painting for a year on one wall, as far as each was painted.
export default function GalleryScreen() {
  // Drawn again when the day turns over.
  useToday();
  const thisMonth = Number(TODAY.slice(5, 7)) - 1;
  useLibrary();
  const [year, setYear] = useState(YEAR);
  const [month, setMonth] = useState(thisMonth);
  const [open, setOpen] = useState(false);
  // The wall goes back as far as the reading does.
  const firstYear = Number(allSessions()[0]?.date.slice(0, 4) ?? YEAR);

  const months: WallMonth[] = monthNames.map((_, index) => {
    const days = daysOfMonth(year, index);
    return {
      month: index,
      days: days.length,
      painted: days.filter((day) => day.sessions.length > 0).length,
      future: year === YEAR && index > thisMonth,
      current: year === YEAR && index === thisMonth,
    };
  });
  const finished = months.filter((entry) => entry.painted === entry.days).length;

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow="Tablo koleksiyonu"
        title={String(year)}
        subtitle={
          finished > 0
            ? `${months.length} tablodan ${finished} tanesi tamamlandı.`
            : 'Bir ayı her gün okursan tablosu tamamlanır.'
        }
        actions={
          firstYear < YEAR ? (
            <>
              {year > firstYear ? (
                <IconButton plain icon="chevronLeft" label="Önceki yıl" onPress={() => setYear(year - 1)} />
              ) : null}
              {year < YEAR ? (
                <IconButton plain icon="chevronRight" label="Sonraki yıl" onPress={() => setYear(year + 1)} />
              ) : null}
            </>
          ) : null
        }
      />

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
    marginTop: -spacing.md,
  },
}));
