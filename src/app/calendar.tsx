import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, IconButton, PageHeader, Screen, StatTile, Text } from '@/components/ui';
import { type Day, monthNames, monthStats, shortDate } from '@/data/readingLog';
import { MonthCalendar } from '@/features/year/MonthCalendar';
import { useMonthStepper } from '@/features/year/useMonthStepper';
import { todayIso } from '@/lib/dates';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';

// The month day by day: what was read on each, and the month's numbers.
// Its painting and its board have pages of their own.
export default function CalendarScreen() {
  // Drawn again when the day turns over.
  useToday();
  const { year, month, atToday, step } = useMonthStepper();
  const [day, setDay] = useState<Day | null>(null);
  // Older links asked for the painting here; it lives on its own page now.
  const { view } = useLocalSearchParams<{ view?: string }>();
  const stats = monthStats(year, month);

  const move = (by: number) => {
    step(by);
    setDay(null);
  };

  if (view === 'painting') return <Redirect href="/painting" />;

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow="Okuma takvimi"
        title={monthNames[month]}
        subtitle={String(year)}
        actions={
          <>
            <IconButton plain icon="chevronLeft" label="Önceki ay" onPress={() => move(-1)} />
            {atToday ? null : <IconButton plain icon="chevronRight" label="Sonraki ay" onPress={() => move(1)} />}
          </>
        }
      />

      <MonthCalendar year={year} month={month} selected={day?.date ?? null} onSelect={setDay} />
      {day ? <DayNote day={day} /> : null}

      <View style={styles.stats}>
        <StatTile value={String(stats.finished.length)} label="kitap bitirdin" />
        <StatTile value={stats.pages.toLocaleString('tr-TR')} label="sayfa okudun" />
      </View>
      <View style={styles.stats}>
        <StatTile value={String(stats.readingDays)} label="gün okudun" />
        <StatTile value={`${stats.longestRun} gün`} label="en uzun seri" />
      </View>
    </Screen>
  );
}

// What was read and finished on the tapped day.
function DayNote({ day }: { day: Day }) {
  const read = new Set(day.sessions.map((session) => session.book.id));
  // Books finished that day without a session logged for them.
  const finishedOnly = day.finishes.filter((book) => !read.has(book.id));
  const done = new Set(day.finishes.map((book) => book.id));
  const isToday = day.date === todayIso();
  return (
    <View style={styles.note}>
      <Text variant="hand" color="textSecondary">
        {shortDate(day.date)}
      </Text>
      {day.sessions.length === 0 && finishedOnly.length === 0 ? (
        <Text color="textSecondary">
          {isToday ? 'Bugün henüz okuma yok. Gün bitmedi.' : 'Bu tarihte okuma yok. Mum söndü ama ceza yok.'}
        </Text>
      ) : null}
      {day.sessions.map((session, index) => (
        <View key={`${session.book.id}-${index}`} style={styles.noteRow}>
          <View style={[styles.swatch, { backgroundColor: session.book.spine }]} />
          <View style={styles.noteText}>
            <Text variant="bookTitleSmall">{session.book.title}</Text>
            <Text variant="small" color="textSecondary">
              {session.pages} sayfa · {session.minutes} dk
              {done.has(session.book.id) ? ' · bitirdin 🎉' : ''}
            </Text>
          </View>
        </View>
      ))}
      {finishedOnly.map((book) => (
        <View key={`finished-${book.id}`} style={styles.noteRow}>
          <View style={[styles.swatch, { backgroundColor: book.spine }]} />
          <View style={styles.noteText}>
            <Text variant="bookTitleSmall">{book.title}</Text>
            <Text variant="small" color="textSecondary">
              bitirdin 🎉
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: -spacing.md,
  },
  note: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  swatch: {
    width: 8,
    height: 36,
    borderRadius: 2,
  },
  noteText: {
    flex: 1,
  },
}));
