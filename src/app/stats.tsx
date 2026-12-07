import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { BackButton, Icon, PageHeader, Screen, Section, StatTile, Tabs, Text } from '@/components/ui';
import { mainBook } from '@/data/readingLog';
import { currentPeriod, type Finished, type Period, periodLabel, statsFor, stepPeriod } from '@/data/stats';
import { useLibrary } from '@/features/library/libraryStore';
import { EndedChallenges } from '@/features/challenges/EndedChallenges';
import { Columns, Rows } from '@/features/stats/Bars';
import { MoodRing } from '@/features/stats/MoodRing';
import { Stamp } from '@/features/stats/Stamp';
import { MonthCalendar } from '@/features/year/MonthCalendar';
import { useToday } from '@/lib/today';
import { colors, contentColumn, radii, spacing, themed } from '@/theme';
import { locale, t } from '@/i18n';

const kinds: Period['kind'][] = ['month', 'year', 'all'];

const number = (value: number) => value.toLocaleString(locale());

// How a number compares with the month or year before: "+2", "−40", or the same.
// Only for a month or year that is over: one still running would always
// look behind the whole one before it.
function change(now: number, before: number | undefined, period: Period): string | undefined {
  if (before === undefined || period.kind === 'all' || !stepPeriod(period, 1)) return undefined;
  // Nothing then and nothing now is not worth saying.
  if (now === before) return now ? t().stats.same[period.kind] : undefined;
  return t().stats.changed[period.kind](`${now > before ? '+' : '−'}${number(Math.abs(now - before))}`);
}

// The reader's reading in numbers, month by month and year by year: what
// they finished, laid out as a sheet of stamps, and how they read.
export default function StatsScreen() {
  // Drawn again when the day turns over.
  useToday();
  useLibrary();
  const screen = useWindowDimensions();
  const [period, setPeriod] = useState<Period>(() => currentPeriod('month'));
  const stats = statsFor(period);
  const back = stepPeriod(period, -1);
  const forward = stepPeriod(period, 1);
  const nothing = stats.books === 0 && stats.pages === 0;
  const words = t().stats;

  // Four stamps to a row on the sheet, inside its own margin.
  const width = Math.min(screen.width, contentColumn.maxWidth) - spacing.screen * 2 - spacing.md * 2;
  const perRow = 4;
  const stampWidth = Math.floor((width - spacing.sm * (perRow - 1)) / perRow);

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={words.eyebrow} title={words.title} />

      <Tabs
        options={kinds.map((kind) => ({ value: kind, label: words.kinds[kind] }))}
        value={period.kind}
        onChange={(kind) => setPeriod(currentPeriod(kind))}
      />

      {period.kind === 'all' ? null : (
        <View style={styles.stepper}>
          <Step label={words.previous} icon="chevronLeft" onPress={back ? () => setPeriod(back) : undefined} />
          <Text variant="heading" accessibilityLiveRegion="polite">
            {periodLabel(period)}
          </Text>
          <Step label={words.next} icon="chevronRight" onPress={forward ? () => setPeriod(forward) : undefined} />
        </View>
      )}

      <View style={styles.tiles}>
        <View style={styles.tileRow}>
          <StatTile value={number(stats.books)} label={words.booksFinished(stats.books)} note={change(stats.books, stats.earlier?.books, period)} />
          <StatTile value={number(stats.pages)} label={words.pagesRead(stats.pages)} note={change(stats.pages, stats.earlier?.pages, period)} />
        </View>
        <View style={styles.tileRow}>
          {/* A reader who never runs the timer has no hours: a dash and how
              to fill it say more than a zero would. */}
          {stats.hours || stats.earlier?.hours ? (
            <StatTile value={number(stats.hours)} label={words.hours(stats.hours)} note={change(stats.hours, stats.earlier?.hours, period)} />
          ) : (
            <StatTile value="–" label={words.hours(0)} note={words.noHours} />
          )}
          <StatTile value={number(stats.days)} label={words.daysRead(stats.days)} note={change(stats.days, stats.earlier?.days, period)} />
        </View>
      </View>

      {nothing ? (
        <View style={styles.empty}>
          <Text variant="subheading" align="center">
            {period.kind === 'all' ? words.nothingYet : words.emptyPeriod}
          </Text>
          <Text color="textSecondary" align="center">
            {words.emptyBody}
          </Text>
        </View>
      ) : null}

      {/* A month is its calendar: each day the book being read, filling up,
          and the books finished stuck on as stamps. */}
      {period.kind === 'month' && !nothing ? (
        <Section title={words.monthCalendar} note={stats.books ? words.stamps(stats.books) : undefined}>
          <MonthCalendar
            year={period.year}
            month={period.month}
            selected={null}
            onSelect={(day) => {
              const book = mainBook(day);
              if (book) router.push({ pathname: '/book/[id]', params: { id: book.id } });
            }}
          />
        </Section>
      ) : null}

      {/* A year, or all of it, is one sheet of stamps. */}
      {period.kind !== 'month' && stats.finished.length ? (
        <Section title={words.collection} note={t().common.books(stats.finished.length)}>
          <View style={styles.sheet}>
            <View style={styles.sheetHead}>
              <Text variant="eyebrow" color="textSecondary">
                Bookish · {periodLabel(period)}
              </Text>
              <Text variant="caption" color="textSecondary">
                {words.sheetPages(number(stats.finished.reduce((sum, finish) => sum + finish.book.pages, 0)))}
              </Text>
            </View>
            <Stamps finished={stats.finished} width={stampWidth} />
          </View>
        </Section>
      ) : null}

      {stats.pages ? (
        <Section title={stats.overTime.title}>
          <Columns bars={stats.overTime.bars} unit={words.pageUnit} />
        </Section>
      ) : null}

      {stats.pages ? (
        <Section title={words.weekdays} note={words.pagesNote}>
          <Columns bars={stats.weekdays} height={72} />
        </Section>
      ) : null}

      {stats.moods.length ? (
        <Section title={words.howYouRead} note={words.moodsNote}>
          <MoodRing moods={stats.moods} format={words.times} />
        </Section>
      ) : null}

      {stats.pages || stats.pace.daysPerBook ? (
        <Section title={words.pace}>
          <View style={styles.facts}>
            {stats.pace.pagesPerDay ? <Fact value={number(stats.pace.pagesPerDay)} label={words.pagesPerDay} /> : null}
            {stats.pace.daysPerBook ? <Fact value={t().common.days(stats.pace.daysPerBook)} label={words.daysPerBook} /> : null}
            {stats.pace.longestRun > 1 ? <Fact value={t().common.days(stats.pace.longestRun)} label={words.longestRun} /> : null}
          </View>
        </Section>
      ) : null}

      {stats.averageRating ? (
        <Section title={words.ratings} note={words.average(stats.averageRating.toLocaleString(locale(), { maximumFractionDigits: 1 }))}>
          <Columns bars={stats.ratings.map((bar) => ({ ...bar, label: `${bar.label} ★` }))} height={72} />
        </Section>
      ) : null}

      {stats.authors.length ? (
        <Section title={words.authors}>
          <Rows rows={stats.authors} />
        </Section>
      ) : null}

      {stats.finished.length ? (
        <Section title={words.lengths}>
          <Rows rows={stats.lengths.filter((row) => row.count > 0)} />
          {stats.longest && stats.shortest ? (
            <Text variant="small" color="textSecondary">
              {words.longestShortest(stats.longest.title, number(stats.longest.pages), stats.shortest.title, number(stats.shortest.pages))}
            </Text>
          ) : null}
        </Section>
      ) : null}

      {stats.decades.length ? (
        <Section title={words.decades} note={words.decadesNote}>
          <Rows rows={stats.decades} />
        </Section>
      ) : null}

      {stats.publishers.length ? (
        <Section title={words.publishers}>
          <Rows rows={stats.publishers} />
        </Section>
      ) : null}

      <EndedChallenges />

      {period.kind === 'year' && stats.books ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/wrapped', params: { year: String(period.year) } })}
          style={({ pressed }) => [styles.wrapped, pressed && styles.pressed]}
        >
          <View style={styles.wrappedText}>
            <Text variant="eyebrow" color="heroActionText" style={styles.dim}>
              {words.watchStory}
            </Text>
            <Text variant="subheading" color="heroActionText">
              {words.wrapped(period.year)}
            </Text>
          </View>
          <Icon name="chevronRight" size={18} color="heroActionText" strokeWidth={2} />
        </Pressable>
      ) : null}
    </Screen>
  );
}

function Stamps({ finished, width }: { finished: Finished[]; width: number }) {
  return (
    <View style={styles.stamps}>
      {finished.map((finish) => (
        <Stamp key={finish.book.id} finish={finish} width={width} />
      ))}
    </View>
  );
}

function Step({ label, icon, onPress }: { label: string; icon: 'chevronLeft' | 'chevronRight'; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={spacing.sm}
      style={({ pressed }) => [styles.step, pressed && styles.pressed, !onPress && styles.stepOff]}
    >
      <Icon name={icon} size={18} color="text" strokeWidth={2} />
    </Pressable>
  );
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.fact}>
      <Text variant="heading">{value}</Text>
      <Text variant="small" color="textSecondary" style={styles.factLabel}>
        {label}
      </Text>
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
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  step: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepOff: {
    opacity: 0.3,
  },
  pressed: {
    opacity: 0.8,
  },
  tiles: {
    gap: spacing.sm,
  },
  tileRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  empty: {
    gap: spacing.sm,
    paddingVertical: spacing.lg,
  },
  sheet: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.highlight,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  stamps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  facts: {
    gap: spacing.md,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.md,
  },
  factLabel: {
    flex: 1,
  },
  wrapped: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.heroAction,
  },
  wrappedText: {
    flex: 1,
    gap: 2,
  },
  dim: {
    opacity: 0.75,
  },
}));
