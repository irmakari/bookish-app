import { BackButton, IconButton, PageHeader, Screen } from '@/components/ui';
import { monthNames, monthStats } from '@/data/readingLog';
import { PolaroidBoard } from '@/features/year/PolaroidBoard';
import { useMonthStepper } from '@/features/year/useMonthStepper';
import { useToday } from '@/lib/today';
import { spacing, themed } from '@/theme';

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
        eyebrow="Okuma panosu"
        title={monthNames[month]}
        subtitle={finished.length ? `${year} · ${finished.length} kitap bitti` : String(year)}
        actions={
          <>
            <IconButton plain icon="chevronLeft" label="Önceki ay" onPress={() => step(-1)} />
            {atToday ? null : <IconButton plain icon="chevronRight" label="Sonraki ay" onPress={() => step(1)} />}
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
