import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, Button, IconButton, PageHeader, Screen, Section, StatTile, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { type Day, daysOfMonth, monthNames, monthStats, shortDate, weekday, weekdayNames } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { PagesThatDaySheet } from '@/features/library/PagesThatDay';
import { FLAME, MonthCalendar } from '@/features/year/MonthCalendar';
import { useMonthStepper } from '@/features/year/useMonthStepper';
import { todayIso } from '@/lib/dates';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';
import { locale, t } from '@/i18n';

// The month day by day: what was read on each, and the month's numbers.
// Its painting and its board have pages of their own.
export default function CalendarScreen() {
  // Drawn again when the day turns over.
  useToday();
  // Drawn again when reading is added, so the open day shows it.
  useLibrary();
  const { year, month, atToday, step } = useMonthStepper();
  const [selected, setSelected] = useState<string | null>(null);
  const day = selected ? (daysOfMonth(year, month).find((each) => each.date === selected) ?? null) : null;
  // Older links asked for the painting here; it lives on its own page now.
  const { view } = useLocalSearchParams<{ view?: string }>();
  const stats = monthStats(year, month);

  const move = (by: number) => {
    step(by);
    setSelected(null);
  };

  if (view === 'painting') return <Redirect href="/painting" />;

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={t().year.calendar}
        title={monthNames[month]}
        subtitle={String(year)}
        actions={
          <>
            <IconButton plain icon="chevronLeft" label={t().year.previousMonth} onPress={() => move(-1)} />
            {atToday ? null : <IconButton plain icon="chevronRight" label={t().year.nextMonth} onPress={() => move(1)} />}
          </>
        }
      />

      <MonthCalendar year={year} month={month} selected={selected} onSelect={(picked) => setSelected(picked.date)} />
      <View style={styles.legend}>
        <View style={styles.flame} />
        <Text variant="caption" color="textSecondary">
          {t().year.legend}
        </Text>
      </View>
      {day ? <DayNote day={day} /> : null}

      {/* The whole month's numbers, apart from the day picked above. */}
      <Section title={t().year.inMonth(monthNames[month])}>
        <View style={styles.stats}>
          <StatTile value={String(stats.finished.length)} label={t().stats.booksFinished(stats.finished.length)} />
          <StatTile value={stats.pages.toLocaleString(locale())} label={t().stats.pagesRead(stats.pages)} />
        </View>
        <View style={styles.stats}>
          <StatTile value={String(stats.readingDays)} label={t().stats.daysRead(stats.readingDays)} />
          <StatTile value={t().common.days(stats.longestRun)} label={t().year.longestStreak} />
        </View>
      </Section>
    </Screen>
  );
}

// What was read and finished on the tapped day, one line a book. A book
// finished with no pages logged that day can have them added.
function DayNote({ day }: { day: Day }) {
  const [adding, setAdding] = useState<Book | null>(null);
  const done = new Set(day.finishes.map((book) => book.id));
  // Every sitting with a book that day, added up.
  const books = new Map<string, { book: Book; pages: number; minutes: number }>();
  for (const session of day.sessions) {
    const sum = books.get(session.book.id) ?? { book: session.book, pages: 0, minutes: 0 };
    books.set(session.book.id, { ...sum, pages: sum.pages + session.pages, minutes: sum.minutes + session.minutes });
  }
  // Books finished that day without a session logged for them.
  const finishedOnly = day.finishes.filter((book) => !books.has(book.id));
  const isToday = day.date === todayIso();
  return (
    <View style={styles.note}>
      <Text variant="subheading">
        {t().year.dayHeading(shortDate(day.date), weekdayNames[weekday(day.date)])}
      </Text>
      {books.size === 0 && finishedOnly.length === 0 ? (
        <Text variant="small" color="textSecondary">
          {isToday ? t().year.notToday : t().year.noReading}
        </Text>
      ) : null}
      {[...books.values()].map(({ book, pages, minutes }) => (
        <View key={book.id} style={styles.noteRow}>
          <View style={[styles.swatch, { backgroundColor: book.spine }]} />
          <View style={styles.noteText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {book.title}
            </Text>
            <Text variant="small" color="textSecondary">
              {[pages ? t().common.pages(pages) : '', minutes ? t().timeline.minutes(minutes) : '', done.has(book.id) ? t().year.finished : '']
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </View>
        </View>
      ))}
      {finishedOnly.map((book) => (
        <View key={`finished-${book.id}`} style={styles.noteRow}>
          <View style={[styles.swatch, { backgroundColor: book.spine }]} />
          <View style={styles.noteText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {book.title}
            </Text>
            <Text variant="small" color="textSecondary">
              {t().year.finished}
            </Text>
          </View>
          <Button variant="quiet" size="sm" label={t().year.addPages} onPress={() => setAdding(book)} />
        </View>
      ))}
      <PagesThatDaySheet book={adding} date={day.date} onClose={() => setAdding(null)} />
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
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: -spacing.md,
  },
  flame: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: FLAME,
  },
}));
