import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, Section, Text } from '@/components/ui';
import { type ActivityDay, type ActivityItem, bookActivity } from '@/data/bookActivity';
import { countMoods } from '@/data/readingMoods';
import { dayLabel } from '@/features/library/DayPicker';
import { percentAt } from '@/features/library/percentMode';
import { type Entry, useLibrary } from '@/features/library/libraryStore';
import { localIso, todayIso } from '@/lib/dates';
import { colors, spacing, themed } from '@/theme';
import { t } from '@/i18n';

import { MoodSummary, MoodTags } from './MoodTags';

// How many days show before "Tümünü gör".
const FIRST = 4;

type Props = {
  bookId: string;
  entry: Entry;
  pages: number;
  // Followed by percentage: where the reader got to reads as a percentage.
  percent: boolean;
  onEditStart: () => void;
  onEditFinish: () => void;
};

// The reader's days with a book, newest first: when it went on the shelf,
// when they started, what they read, the notes and quotes they wrote and
// the day they finished. The start and finish can be corrected from here.
export function BookTimeline({ bookId, entry, pages, percent, onEditStart, onEditFinish }: Props) {
  const { sessions } = useLibrary();
  const days = useMemo(() => bookActivity(bookId, entry, sessions, pages), [bookId, entry, sessions, pages]);
  const moods = useMemo(
    () => countMoods(sessions.filter((session) => session.bookId === bookId).map((session) => session.mood)),
    [bookId, sessions],
  );
  const [all, setAll] = useState(false);
  const shown = all ? days : days.slice(0, FIRST);
  const missingStart = entry.status !== 'tbr' && !entry.startedAt;
  const missingFinish = entry.status === 'read' && !entry.finishedAt;

  return (
    <Section title={t().timeline.title}>
      {moods.length ? (
        <View style={styles.summary}>
          <MoodSummary moods={moods} />
        </View>
      ) : null}
      <View>
        {shown.map((item, index) => (
          <Day
            key={item.date}
            day={item}
            last={index === shown.length - 1}
            pages={pages}
            percent={percent}
            onEditStart={onEditStart}
            onEditFinish={onEditFinish}
          />
        ))}
      </View>
      {days.length > FIRST ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setAll(!all)}
          hitSlop={spacing.sm}
          style={({ pressed }) => [styles.more, pressed && styles.pressed]}
        >
          <Text variant="label" color="accent">
            {all ? t().book.showLess : t().timeline.showAll(days.length)}
          </Text>
        </Pressable>
      ) : null}
      {missingStart || missingFinish ? (
        <View style={styles.missing}>
          {missingStart ? <AddDate label={t().timeline.addStart} onPress={onEditStart} /> : null}
          {missingFinish ? <AddDate label={t().timeline.addFinish} onPress={onEditFinish} /> : null}
        </View>
      ) : null}
    </Section>
  );
}

function Day({
  day,
  last,
  pages,
  percent,
  onEditStart,
  onEditFinish,
}: {
  day: ActivityDay;
  last: boolean;
  pages: number;
  percent: boolean;
  onEditStart: () => void;
  onEditFinish: () => void;
}) {
  const finished = day.items.some((item) => item.kind === 'finished');
  return (
    <View style={styles.day}>
      <View style={styles.rail}>
        <View style={[styles.dot, finished && styles.dotFinished]} />
        {last ? null : <View style={styles.line} />}
      </View>
      <View style={[styles.body, !last && styles.bodySpaced]}>
        <Text variant="label" color="text">
          {whenLabel(day.date)}
        </Text>
        {day.items.map((item) =>
          item.kind === 'started' || item.kind === 'finished' ? (
            <Pressable
              key={item.kind}
              accessibilityRole="button"
              accessibilityHint={t().timeline.changeDate}
              onPress={item.kind === 'started' ? onEditStart : onEditFinish}
              hitSlop={spacing.xs}
              style={({ pressed }) => [styles.editable, pressed && styles.pressed]}
            >
              <Text variant="small" color={finished && item.kind === 'finished' ? 'text' : 'textSecondary'}>
                {itemLabel(item, pages, percent)}
              </Text>
              <Icon name="edit" size={12} color="textMuted" />
            </Pressable>
          ) : item.kind === 'read' ? (
            <View key={item.kind}>
              <Text variant="small" color="text">
                {itemLabel(item, pages, percent)}
              </Text>
              <MoodTags moods={item.moods} />
            </View>
          ) : (
            <Text key={item.kind} variant="small" color="textSecondary">
              {itemLabel(item, pages, percent)}
            </Text>
          ),
        )}
      </View>
    </View>
  );
}

// A day the reader has not given yet, as a prompt to add it.
function AddDate({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={spacing.xs}
      style={({ pressed }) => [styles.editable, pressed && styles.pressed]}
    >
      <Text variant="small" color="accent">
        {label}
      </Text>
      <Icon name="edit" size={12} color="accent" />
    </Pressable>
  );
}

// "Bugün", "Dün", else "5 Aralık" (with the year when it is not this one).
function whenLabel(date: string): string {
  if (date === todayIso()) return t().timeline.today;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  if (date === localIso(yesterday)) return t().timeline.yesterday;
  return dayLabel(date);
}

function duration(minutes: number): string {
  if (minutes < 60) return t().timeline.minutes(minutes);
  return t().timeline.hours(Math.floor(minutes / 60), minutes % 60);
}

function itemLabel(item: ActivityItem, pages: number, percent: boolean): string {
  switch (item.kind) {
    case 'added':
      return t().timeline.added;
    case 'started':
      return t().timeline.started;
    case 'finished':
      return t().timeline.finished;
    case 'notes':
      return t().timeline.notes(item.count);
    case 'quotes':
      return t().timeline.quotes(item.count);
    case 'read': {
      const time = item.minutes ? duration(item.minutes) : '';
      if (!item.pages) return t().timeline.readFor(time);
      const where =
        item.reached === null
          ? ''
          : percent
            ? t().timeline.reachedPercent(percentAt(item.reached, pages))
            : t().timeline.reachedPage(item.reached);
      return t().timeline.readPages(item.pages, where, time);
    }
  }
}

const DOT = 9;

const styles = themed(() => ({
  summary: {
    marginBottom: spacing.md,
  },
  day: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  // A dot for each day, on a thin line down to the next.
  rail: {
    width: DOT,
    alignItems: 'center',
    paddingTop: 5,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    backgroundColor: colors.background,
  },
  dotFinished: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  line: {
    flex: 1,
    width: 1.5,
    marginTop: 3,
    backgroundColor: colors.borderStrong,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  bodySpaced: {
    paddingBottom: spacing.md,
  },
  editable: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
  },
  // Lined up with the days' words, past the rail.
  more: {
    alignSelf: 'flex-start',
    marginLeft: DOT + spacing.md,
  },
  missing: {
    gap: 2,
    marginLeft: DOT + spacing.md,
  },
  pressed: {
    opacity: 0.6,
  },
}));
