import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { useEntry } from '@/features/library/libraryStore';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

import { lastDays } from './hobby';
import { solve, solvedOn, usePuzzleDays } from './puzzleStore';

// What a long press on +1 offers.
const MANY = [2, 3, 5, 10];

// How far along a puzzle book is, a big +1 (held, a few at once), taking
// one back, and the last week's days: on the hobby shelf's card and on the
// puzzle book's own page.
export function PuzzleCounter({ book }: { book: Book }) {
  const today = useToday();
  const entry = useEntry(book.id);
  const days = usePuzzleDays();
  const [many, setMany] = useState(false);
  const s = t().hobby;
  const total = entry?.puzzles ?? book.puzzles ?? 0;
  const solved = Math.min(total, entry?.page ?? 0);
  const done = total > 0 && solved >= total;
  const share = total ? solved / total : 0;
  const week = lastDays(today, 7);

  const add = (by: number) => {
    if (by > 0 && solved + by >= total) successFeedback();
    else tapFeedback();
    solve(book.id, by);
  };

  return (
    <View style={styles.counter}>
      <View accessible accessibilityLabel={s.progressLabel(solved, total)} style={styles.progress}>
        <Text variant="display">{s.progress(solved, total)}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round(share * 100)}%` }]} />
        </View>
        {done ? (
          <Text variant="small" color="accent">
            {s.finished}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.undoLabel}
          disabled={solved === 0}
          onPress={() => add(-1)}
          hitSlop={8}
          style={({ pressed }) => [styles.undo, pressed && styles.pressed, solved === 0 && styles.disabled]}
        >
          <Text variant="label" color="textSecondary">
            {s.undo}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.plusOne}
          accessibilityHint={s.holdHint}
          disabled={done}
          onPress={() => add(1)}
          onLongPress={() => {
            tapFeedback();
            setMany(!many);
          }}
          style={({ pressed }) => [styles.plus, pressed && styles.plusPressed, done && styles.disabled]}
        >
          <Text variant="title" color="textOnAccent">
            +1
          </Text>
        </Pressable>
        <View style={styles.undo} />
      </View>

      {many && !done ? (
        <View style={styles.many}>
          {MANY.map((by) => (
            <Pressable
              key={by}
              accessibilityRole="button"
              accessibilityLabel={s.plusMany(by)}
              onPress={() => {
                add(by);
                setMany(false);
              }}
              style={({ pressed }) => [styles.manyChip, pressed && styles.pressed]}
            >
              <Text variant="label">+{by}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text variant="caption" color="textMuted" style={styles.hint}>
          {s.holdHint}
        </Text>
      )}

      <View style={styles.week}>
        <View style={styles.weekHead}>
          <Text variant="label">{s.today(solvedOn(days, book.id, today))}</Text>
          <Text variant="caption" color="textSecondary">
            {s.lastWeek}
          </Text>
        </View>
        <View style={styles.dots}>
          {week.map((day) => {
            const count = solvedOn(days, book.id, day);
            const date = new Date(`${day}T12:00:00`);
            return (
              <View key={day} style={styles.day}>
                <View style={[styles.dot, count > 0 && styles.dotOn, day === today && styles.dotToday]}>
                  {count > 0 ? (
                    <Text variant="caption" color="textOnAccent">
                      {count}
                    </Text>
                  ) : null}
                </View>
                <Text variant="caption" color="textMuted">
                  {t().weekdayInitials[(date.getDay() + 6) % 7]}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = themed(() => ({
  counter: {
    gap: spacing.lg,
  },
  pressed: {
    opacity: 0.7,
  },
  progress: {
    gap: spacing.sm,
    alignItems: 'center',
  },
  track: {
    alignSelf: 'stretch',
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  undo: {
    width: 72,
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  plus: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plusPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
  disabled: {
    opacity: 0.4,
  },
  many: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  manyChip: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  hint: {
    textAlign: 'center',
  },
  week: {
    gap: spacing.sm,
  },
  weekHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  day: {
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOn: {
    backgroundColor: colors.accent,
  },
  dotToday: {
    borderWidth: 2,
    borderColor: colors.text,
  },
}));
