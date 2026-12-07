import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Icon, Sheet, Text } from '@/components/ui';
import { monthNames, weekday, weekdayInitials } from '@/data/readingLog';
import { tapFeedback } from '@/lib/haptics';
import { localIso, todayIso } from '@/lib/dates';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

const GAP = 4;

// A month at a time, to pick a day from today on: the day a club means to
// finish its book.
export function DatePickSheet({
  visible,
  value,
  onClose,
  onPick,
}: {
  visible: boolean;
  value?: string;
  onClose: () => void;
  onPick: (date: string) => void;
}) {
  const today = todayIso();
  const start = value ?? today;
  const [shown, setShown] = useState(() => ({ year: Number(start.slice(0, 4)), month: Number(start.slice(5, 7)) - 1 }));
  const [chosen, setChosen] = useState<string | undefined>(value);
  const [width, setWidth] = useState(0);
  const cell = width > 0 ? Math.floor((width - GAP * 6) / 7) : 0;

  const count = new Date(shown.year, shown.month + 1, 0).getDate();
  const days = Array.from({ length: count }, (_, index) => localIso(new Date(shown.year, shown.month, index + 1)));
  const lead = weekday(days[0]);
  const thisMonth = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1;
  const atStart = shown.year * 12 + shown.month <= thisMonth;
  // Two years ahead is far enough for any book.
  const atEnd = shown.year * 12 + shown.month >= thisMonth + 24;
  const move = (step: number) =>
    setShown(({ year, month }) => {
      const next = year * 12 + month + step;
      return { year: Math.floor(next / 12), month: next % 12 };
    });

  return (
    <Sheet visible={visible} onClose={onClose} title={t().club.pickDate}>
      <View style={styles.head}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t().club.previousMonth}
          disabled={atStart}
          onPress={() => move(-1)}
          hitSlop={10}
          style={atStart && styles.off}
        >
          <Icon name="chevronLeft" size={20} color="textSecondary" />
        </Pressable>
        <Text variant="bodyStrong">
          {monthNames[shown.month]} {shown.year}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t().club.nextMonth}
          disabled={atEnd}
          onPress={() => move(1)}
          hitSlop={10}
          style={atEnd && styles.off}
        >
          <Icon name="chevronRight" size={20} color="textSecondary" />
        </Pressable>
      </View>
      <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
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
              <View key={`lead-${index}`} style={{ width: cell, height: cell }} />
            ))}
            {days.map((date) => {
              const past = date < today;
              const selected = date === chosen;
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: past }}
                  disabled={past}
                  onPress={() => {
                    tapFeedback();
                    setChosen(date);
                  }}
                  style={[
                    styles.day,
                    { width: cell, height: cell },
                    date === today && styles.today,
                    selected && styles.selected,
                  ]}
                >
                  <Text
                    variant="body"
                    color={selected ? 'textOnAccent' : past ? 'textMuted' : 'text'}
                    style={past && styles.past}
                  >
                    {Number(date.slice(8))}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
      <Button
        label={t().club.pickThisDate}
        disabled={!chosen}
        onPress={() => {
          if (chosen) onPick(chosen);
        }}
      />
    </Sheet>
  );
}

const styles = themed(() => ({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  off: {
    opacity: 0.3,
  },
  week: {
    flexDirection: 'row',
    gap: GAP,
    marginBottom: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
  },
  day: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pill,
  },
  today: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  selected: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
  past: {
    opacity: 0.4,
  },
}));
