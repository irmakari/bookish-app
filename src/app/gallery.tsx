import { useState } from 'react';
import { BackButton, IconButton, PageHeader, Screen, Sheet, useAfterSheet } from '@/components/ui';
import { daysOfMonth, monthNames, paintedDays, readingDates, TODAY, YEAR } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { MonthPainting } from '@/features/year/MonthPainting';
import { PaintingWall, type WallMonth } from '@/features/year/PaintingWall';
import { useToday } from '@/lib/today';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Every month's painting for a year on one wall, as far as each was painted.
export default function GalleryScreen() {
  // Drawn again when the day turns over.
  useToday();
  const thisMonth = Number(TODAY.slice(5, 7)) - 1;
  useLibrary();
  const [year, setYear] = useState(YEAR);
  const [month, setMonth] = useState(thisMonth);
  const [open, setOpen] = useState(false);
  // The share screen waits until the sheet has gone.
  const { after, run } = useAfterSheet();
  // The wall goes back as far as the reading does.
  const firstYear = Number(readingDates()[0]?.slice(0, 4) ?? YEAR);

  const months: WallMonth[] = monthNames.map((_, index) => {
    const days = daysOfMonth(year, index);
    return {
      month: index,
      days: days.length,
      painted: paintedDays(year, index),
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
        eyebrow={t().art.collection}
        title={String(year)}
        subtitle={
          finished > 0 ? t().art.completed(finished, months.length) : t().art.howToComplete
        }
        actions={
          firstYear < YEAR ? (
            <>
              {year > firstYear ? (
                <IconButton plain icon="chevronLeft" label={t().art.previousYear} onPress={() => setYear(year - 1)} />
              ) : null}
              {year < YEAR ? (
                <IconButton plain icon="chevronRight" label={t().art.nextYear} onPress={() => setYear(year + 1)} />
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

      <Sheet visible={open} onClose={() => setOpen(false)} onHidden={run}>
        <MonthPainting
          year={year}
          month={month}
          leave={(go) => {
            after(go);
            setOpen(false);
          }}
        />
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
