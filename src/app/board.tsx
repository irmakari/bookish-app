import { BackButton, IconButton, PageHeader, Screen } from '@/components/ui';
import { monthNames, monthStats } from '@/data/readingLog';
import { PolaroidBoard } from '@/features/year/PolaroidBoard';
import { useMonthStepper } from '@/features/year/useMonthStepper';
import { useToday } from '@/lib/today';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// The month's finished books, pinned to a board.
export default function BoardScreen() {
  // Drawn again when the day turns over.
  useToday();
  const { year, month, atToday, step } = useMonthStepper();
  const { finished } = monthStats(year, month);

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={t().art.board}
        title={monthNames[month]}
        subtitle={finished.length ? t().art.boardSubtitle(year, finished.length) : String(year)}
        actions={
          <>
            <IconButton plain icon="chevronLeft" label={t().art.previousMonth} onPress={() => step(-1)} />
            {atToday ? null : <IconButton plain icon="chevronRight" label={t().art.nextMonth} onPress={() => step(1)} />}
          </>
        }
      />
      <PolaroidBoard finished={finished} />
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
