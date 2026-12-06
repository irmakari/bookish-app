import { router } from 'expo-router';

import { BackButton, Button, IconButton, PageHeader, Screen } from '@/components/ui';
import { monthNames } from '@/data/readingLog';
import { MonthPainting } from '@/features/year/MonthPainting';
import { useMonthStepper } from '@/features/year/useMonthStepper';
import { useToday } from '@/lib/today';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// The month's painting: a piece is set for every day read.
export default function PaintingScreen() {
  // Drawn again when the day turns over.
  useToday();
  const { year, month, atToday, step } = useMonthStepper();

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={t().art.monthsPainting}
        title={monthNames[month]}
        subtitle={String(year)}
        actions={
          <>
            <IconButton plain icon="chevronLeft" label={t().art.previousMonth} onPress={() => step(-1)} />
            {atToday ? null : <IconButton plain icon="chevronRight" label={t().art.nextMonth} onPress={() => step(1)} />}
            <IconButton
              plain
              icon="share"
              label={t().art.share}
              onPress={() => router.push({ pathname: '/share/painting', params: { year: String(year), month: String(month) } })}
            />
          </>
        }
      />
      <MonthPainting year={year} month={month} inPage />
      <Button variant="quiet" label={t().art.allPaintings} onPress={() => router.push('/gallery')} />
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
