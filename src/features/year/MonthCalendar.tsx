import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { type Day, daysOfMonth, mainBook, TODAY, weekday, weekdayInitials } from '@/data/readingLog';
import { BookCover } from '@/features/book/BookCover';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed, withAlpha } from '@/theme';

const GAP = 6;

type MonthCalendarProps = {
  year: number;
  month: number;
  selected: string | null;
  onSelect: (day: Day) => void;
};

// A month of reading: each day tinted with the book read most that day, and
// the day a book was finished carries its little cover.
export function MonthCalendar({ year, month, selected, onSelect }: MonthCalendarProps) {
  const [width, setWidth] = useState(0);
  const days = daysOfMonth(year, month);
  const lead = weekday(days[0].date);
  const cell = width > 0 ? (width - GAP * 6) / 7 : 0;
  const most = Math.max(1, ...days.map((day) => day.pages));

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
              intensity={day.pages / most}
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
  intensity,
  selected,
  onPress,
}: {
  day: Day;
  size: number;
  intensity: number;
  selected: boolean;
  onPress: () => void;
}) {
  const book = mainBook(day);
  const future = day.date > TODAY;
  const today = day.date === TODAY;
  const number = Number(day.date.slice(8));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${number}. gün${book ? `, ${book.title}` : ''}`}
      disabled={future}
      onPress={onPress}
      style={[
        styles.cell,
        { width: size, height: size * 1.3 },
        book && !day.finished && { backgroundColor: withAlpha(book.spine, 0.18 + intensity * 0.5) },
        today && styles.today,
        selected && styles.selected,
      ]}
    >
      <Text
        variant="caption"
        color={future ? 'placeholder' : 'textSecondary'}
        style={[styles.number, day.finished && styles.numberOnCover]}
      >
        {number}
      </Text>
      {day.finished ? (
        <View style={[styles.cover, { transform: [{ rotate: number % 2 ? '-5deg' : '4deg' }] }]}>
          <BookCover book={day.finished} width={size * 0.62} />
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
    top: 4,
    left: 6,
    fontSize: 11,
  },
  numberOnCover: {
    zIndex: 2,
  },
  cover: {
    marginTop: 6,
    borderRadius: radii.control / 4,
    shadowColor: colors.shadow,
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
}));
