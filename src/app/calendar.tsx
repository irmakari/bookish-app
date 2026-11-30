import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, Button, Chip, IconButton, Screen, Text } from '@/components/ui';
import { type Day, monthNames, monthStats, shortDate, TODAY } from '@/data/readingLog';
import { MonthCalendar } from '@/features/year/MonthCalendar';
import { MonthPainting } from '@/features/year/MonthPainting';
import { PolaroidBoard } from '@/features/year/PolaroidBoard';
import { StatTile } from '@/features/year/StatTile';
import { colors, radii, spacing, themed } from '@/theme';

type View_ = 'calendar' | 'painting' | 'board';

export default function CalendarScreen() {
  const [year, setYear] = useState(Number(TODAY.slice(0, 4)));
  const [month, setMonth] = useState(Number(TODAY.slice(5, 7)) - 1);
  // The shelf's painting row opens straight on the painting.
  const { view: opened } = useLocalSearchParams<{ view?: string }>();
  const [view, setView] = useState<View_>(opened === 'painting' ? 'painting' : 'calendar');
  const [day, setDay] = useState<Day | null>(null);
  const stats = monthStats(year, month);
  const atToday = year === Number(TODAY.slice(0, 4)) && month === Number(TODAY.slice(5, 7)) - 1;

  const step = (by: number) => {
    const next = new Date(Date.UTC(year, month + by, 1));
    setYear(next.getUTCFullYear());
    setMonth(next.getUTCMonth());
    setDay(null);
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="eyebrow" color="textSecondary">
            Okuma takvimi
          </Text>
          <Text variant="display" accessibilityRole="header">
            {monthNames[month]}
          </Text>
          <Text variant="small" color="textSecondary">
            {year}
          </Text>
        </View>
        <View style={styles.arrows}>
          <IconButton icon="chevronLeft" label="Önceki ay" onPress={() => step(-1)} />
          {atToday ? null : <IconButton icon="chevronRight" label="Sonraki ay" onPress={() => step(1)} />}
        </View>
      </View>

      <View style={styles.toggle}>
        <Chip label="Takvim" selected={view === 'calendar'} onPress={() => setView('calendar')} />
        <Chip label="Tablo" selected={view === 'painting'} onPress={() => setView('painting')} />
        <Chip label="Pano" selected={view === 'board'} onPress={() => setView('board')} />
      </View>

      {view === 'calendar' ? (
        <>
          <MonthCalendar year={year} month={month} selected={day?.date ?? null} onSelect={setDay} />
          {day ? <DayNote day={day} /> : null}
        </>
      ) : view === 'painting' ? (
        <>
          <MonthPainting year={year} month={month} />
          <Button
            variant="quiet"
            label="Tüm tabloları gör"
            onPress={() => router.push('/gallery')}
            style={styles.link}
          />
        </>
      ) : (
        <PolaroidBoard finished={stats.finished} />
      )}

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

// What was read on the tapped day.
function DayNote({ day }: { day: Day }) {
  return (
    <View style={styles.note}>
      <Text variant="hand" color="textSecondary">
        {shortDate(day.date)}
      </Text>
      {day.sessions.length === 0 ? (
        <Text color="textSecondary">Bu gün okuma yok. Mum söndü ama ceza yok.</Text>
      ) : (
        day.sessions.map((session) => (
          <View key={session.book.id} style={styles.noteRow}>
            <View style={[styles.swatch, { backgroundColor: session.book.spine }]} />
            <View style={styles.noteText}>
              <Text variant="bookTitleSmall">{session.book.title}</Text>
              <Text variant="small" color="textSecondary">
                {session.pages} sayfa · {session.minutes} dk
                {day.finished?.id === session.book.id ? ' · bitirdin 🎉' : ''}
              </Text>
            </View>
          </View>
        ))
      )}
    </View>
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
    gap: 2,
  },
  arrows: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  toggle: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  link: {
    alignSelf: 'center',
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
