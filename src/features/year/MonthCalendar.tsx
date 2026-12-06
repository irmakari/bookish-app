import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/ui';
import { booksOn, type Day, daysOfMonth, mainBook, progressOn, TODAY, weekday, weekdayInitials } from '@/data/readingLog';
import { BookCover } from '@/features/book/BookCover';
import { outline } from '@/features/stats/Stamp';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed, withAlpha } from '@/theme';
import { t } from '@/i18n';

const GAP = 6;
export const FLAME = '#E09B2D';

type MonthCalendarProps = {
  year: number;
  month: number;
  selected: string | null;
  onSelect: (day: Day) => void;
};

// A month of reading. Each day shows the cover of the book read most that
// day, uncovered as far as the reader had got into it by that evening; the
// rest lies in shadow. The day a book was finished, its cover is whole and
// stuck on as a stamp. A brass dot marks a reading day: one with reading
// logged, the same day that lights the candle and paints the painting. A
// stamp without the dot is a finish with no pages logged that day.
export function MonthCalendar({ year, month, selected, onSelect }: MonthCalendarProps) {
  const [width, setWidth] = useState(0);
  const days = daysOfMonth(year, month);
  const lead = weekday(days[0].date);
  // Whole points, rounded down: seven fractional cells and their gaps can
  // add up to a hair more than the row, which wraps the last day of each
  // week onto the next line and shifts the whole month by a day.
  const cell = width > 0 ? Math.floor((width - GAP * 6) / 7) : 0;

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.root}>
      <View style={styles.week}>
        {weekdayInitials.map((initial) => (
          <Text key={initial} variant="caption" color="textMuted" align="center" style={{ width: cell }}>
            {initial}
          </Text>
        ))}
      </View>
      {cell > 0 ? (
        <View style={styles.grid}>
          {Array.from({ length: lead }, (_, index) => (
            <View key={`lead-${index}`} style={{ width: cell, height: cell * 1.3 }} />
          ))}
          {days.map((day) => (
            <DayCell
              key={day.date}
              day={day}
              size={cell}
              selected={selected === day.date}
              onPress={() => {
                tapFeedback();
                onSelect(day);
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function DayCell({
  day,
  size,
  selected,
  onPress,
}: {
  day: Day;
  size: number;
  selected: boolean;
  onPress: () => void;
}) {
  const book = mainBook(day);
  const future = day.date > TODAY;
  const today = day.date === TODAY;
  const number = Number(day.date.slice(8));
  const progress = book ? progressOn(book, day.date) : 0;
  const others = booksOn(day) - 1;
  const read = day.sessions.length > 0;
  const coverWidth = Math.round(size * 0.6);
  const coverHeight = Math.round(coverWidth * 1.5);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t().art.dayLabel(number)}${
        book ? `, ${book.title}${day.finished ? t().art.dayFinished : t().art.dayPercent(Math.round(progress * 100))}` : ''
      }${others > 0 ? t().art.dayMore(others) : ''}${read ? t().art.dayRead : day.finished ? t().art.dayNoLog : ''}`}
      disabled={future}
      onPress={onPress}
      style={[
        styles.cell,
        { width: size, height: size * 1.3 },
        today && styles.today,
        selected && styles.selected,
      ]}
    >
      <Text variant="caption" color={future ? 'placeholder' : 'textSecondary'} style={styles.number}>
        {number}
      </Text>
      {read ? <View style={styles.lit} /> : null}
      {book && day.finished ? (
        <View style={[styles.stamp, { transform: [{ rotate: number % 2 ? '-5deg' : '4deg' }] }]}>
          <Svg width={coverWidth + 6} height={coverHeight + 6} style={StyleSheet.absoluteFill}>
            <Path d={outline(coverWidth + 6, coverHeight + 6, 1.6)} fill={colors.surface} stroke={colors.borderStrong} strokeWidth={0.75} />
          </Svg>
          <View style={styles.stampInner}>
            <BookCover book={book} width={coverWidth} />
          </View>
        </View>
      ) : book ? (
        <View style={styles.reading}>
          <BookCover book={book} width={coverWidth} />
          {/* What is still to read lies under a paper veil, from the top
              down, with a line where the reader stopped. A dark veil would
              vanish on a dark cover. */}
          <View style={[styles.shade, { height: `${Math.round((1 - progress) * 100)}%` }]} />
        </View>
      ) : null}
      {others > 0 && book ? (
        <View style={styles.more}>
          <Text variant="caption" color="textOnAccent" style={styles.moreText}>
            +{others}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.sm,
  },
  week: {
    flexDirection: 'row',
    gap: GAP,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  cell: {
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  today: {
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  selected: {
    borderWidth: 2,
    borderColor: colors.text,
  },
  number: {
    position: 'absolute',
    top: 2,
    left: 5,
    fontSize: 10,
    zIndex: 2,
  },
  reading: {
    marginTop: 8,
    borderTopRightRadius: 3,
    borderBottomRightRadius: 3,
    overflow: 'hidden',
  },
  shade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: withAlpha(colors.background, 0.78),
    borderBottomWidth: 1.5,
    borderBottomColor: colors.text,
  },
  stamp: {
    marginTop: 8,
    padding: 3,
  },
  stampInner: {
    borderRadius: 1,
    overflow: 'hidden',
  },
  lit: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    // The candle's flame, a little deeper so it shows on light paper too.
    backgroundColor: FLAME,
    zIndex: 2,
  },
  more: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    minWidth: 16,
    paddingHorizontal: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
  },
  moreText: {
    fontSize: 9,
    lineHeight: 13,
  },
}));
