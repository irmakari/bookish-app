import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Icon, Sheet, Text } from '@/components/ui';
import { monthNames, weekdayInitials } from '@/data/readingLog';
import { todayIso } from '@/lib/dates';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

const pad = (n: number) => String(n).padStart(2, '0');
const dayIso = (year: number, month: number, day: number) => `${year}-${pad(month + 1)}-${pad(day)}`;

function yesterdayIso(): string {
  const day = new Date();
  day.setDate(day.getDate() - 1);
  return dayIso(day.getFullYear(), day.getMonth(), day.getDate());
}

// "16 Mart", with the year when it is not this one: "16 Mart 2019".
export function dayLabel(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const thisYear = Number(todayIso().slice(0, 4));
  return `${day} ${monthNames[month - 1]}${year === thisYear ? '' : ` ${year}`}`;
}

// "Bugün", "Dün", else as dayLabel.
function nearLabel(date: string): string {
  if (date === todayIso()) return t().dates.today;
  if (date === yesterdayIso()) return t().dates.yesterday;
  return dayLabel(date);
}

type DayPickerProps = {
  value: string | null;
  onChange: (date: string) => void;
  // The first and last days that can be picked. The last is today at most.
  min?: string;
  max?: string;
};

// A month of days to pick one from, with the month and the year stepped
// separately, so a book read years ago is a few taps away.
export function DayPicker({ value, onChange, min, max = todayIso() }: DayPickerProps) {
  const start = value ?? max;
  const [shown, setShown] = useState({ year: Number(start.slice(0, 4)), month: Number(start.slice(5, 7)) - 1 });
  const { year, month } = shown;
  const count = new Date(year, month + 1, 0).getDate();
  // Monday first.
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const lastShown = dayIso(year, month, count);
  const firstShown = dayIso(year, month, 1);

  const move = (months: number) => {
    tapFeedback();
    const total = year * 12 + month + months;
    // Never past the last month that has a day to pick.
    const limit = Number(max.slice(0, 4)) * 12 + Number(max.slice(5, 7)) - 1;
    const next = Math.min(total, limit);
    setShown({ year: Math.floor(next / 12), month: next % 12 });
  };
  // Back while there are earlier days to pick.
  const canBack = !min || firstShown > min;

  return (
    <View style={styles.root}>
      <View style={styles.steppers}>
        <Stepper
          label={monthNames[month]}
          back={t().dates.previousMonth}
          forward={t().dates.nextMonth}
          onBack={canBack ? () => move(-1) : undefined}
          onForward={lastShown < max ? () => move(1) : undefined}
        />
        <Stepper
          label={String(year)}
          back={t().dates.previousYear}
          forward={t().dates.nextYear}
          onBack={canBack ? () => move(-12) : undefined}
          onForward={lastShown < max ? () => move(12) : undefined}
        />
      </View>

      <View style={styles.grid}>
        {weekdayInitials.map((initial) => (
          <View key={initial} style={styles.cell}>
            <Text variant="caption" color="textMuted">
              {initial}
            </Text>
          </View>
        ))}
        {Array.from({ length: lead }, (_, index) => (
          <View key={`lead-${index}`} style={styles.cell} />
        ))}
        {Array.from({ length: count }, (_, index) => {
          const date = dayIso(year, month, index + 1);
          const disabled = date > max || (!!min && date < min);
          const selected = date === value;
          return (
            <View key={date} style={styles.cell}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${index + 1} ${monthNames[month]} ${year}`}
                accessibilityState={{ selected, disabled }}
                disabled={disabled}
                onPress={() => {
                  tapFeedback();
                  onChange(date);
                }}
                style={({ pressed }) => [styles.day, selected && styles.daySelected, pressed && !selected && styles.dayPressed]}
              >
                <Text variant="label" color={selected ? 'textOnAccent' : disabled ? 'placeholder' : 'text'}>
                  {index + 1}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Stepper({
  label,
  back,
  forward,
  onBack,
  onForward,
}: {
  label: string;
  back: string;
  forward: string;
  onBack?: () => void;
  onForward?: () => void;
}) {
  return (
    <View style={styles.stepper}>
      <Pressable accessibilityRole="button" accessibilityLabel={back} disabled={!onBack} onPress={onBack} hitSlop={8} style={styles.arrow}>
        <Icon name="chevronLeft" size={18} color={onBack ? 'text' : 'placeholder'} />
      </Pressable>
      <Text variant="bodyStrong" align="center" style={styles.stepLabel}>
        {label}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={forward} disabled={!onForward} onPress={onForward} hitSlop={8} style={styles.arrow}>
        <Icon name="chevronRight" size={18} color={onForward ? 'text' : 'placeholder'} />
      </Pressable>
    </View>
  );
}

// Asked when a book is marked read: the day it was finished. Most books are
// finished today or were finished long ago, so those are one tap; a book
// whose day is forgotten stays out of the yearly numbers rather than being
// counted as finished today. A book read on some day was not finished
// before it, so `min`, that day, holds back the days before it and says why.
export function FinishDateChoice({ onPick, min }: { onPick: (date: string | null) => void; min?: string }) {
  const [picking, setPicking] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const yesterday = yesterdayIso();
  const why = min ? <Text variant="caption" color="textMuted" align="center">{t().dates.finishNotBefore(nearLabel(min))}</Text> : null;

  if (picking) {
    return (
      <>
        <DayPicker value={day} onChange={setDay} min={min} />
        {why}
        <Button label={day ? t().dates.saveAs(dayLabel(day)) : t().dates.pickDay} disabled={!day} onPress={() => onPick(day)} />
        <Button variant="quiet" label={t().common.back} onPress={() => setPicking(false)} />
      </>
    );
  }

  return (
    <>
      <Button label={t().dates.today} onPress={() => onPick(todayIso())} />
      <View style={styles.pair}>
        <Button
          variant="secondary"
          label={t().dates.yesterday}
          disabled={!!min && yesterday < min}
          onPress={() => onPick(yesterday)}
          style={styles.flex}
        />
        <Button variant="secondary" label={t().dates.otherDay} onPress={() => setPicking(true)} style={styles.flex} />
      </View>
      {min && yesterday < min ? why : null}
      <Button variant="quiet" label={t().dates.forgot} onPress={() => onPick(null)} />
      <Text variant="caption" color="textMuted" align="center">
        {t().dates.undatedNote}
      </Text>
    </>
  );
}

type DateSheetProps = {
  visible: boolean;
  onClose: () => void;
  title: string;
  value: string | null;
  min?: string;
  max?: string;
  onSave: (date: string) => void;
  // Shown when the date can be taken away, with what to call that.
  clearLabel?: string;
  onClear?: () => void;
};

// Corrects one date on a book: when it was started, or finished.
export function DateSheet({ visible, onClose, title, value, min, max, onSave, clearLabel, onClear }: DateSheetProps) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title}>
      {visible ? <DateForm value={value} min={min} max={max} onSave={onSave} clearLabel={clearLabel} onClear={onClear} /> : null}
    </Sheet>
  );
}

function DateForm({ value, min, max, onSave, clearLabel, onClear }: Omit<DateSheetProps, 'visible' | 'onClose' | 'title'>) {
  const [day, setDay] = useState(value);
  return (
    <>
      <DayPicker value={day} onChange={setDay} min={min} max={max} />
      <Button label={t().common.save} disabled={!day || day === value} onPress={() => day && onSave(day)} />
      {onClear && value ? <Button variant="quiet" label={clearLabel ?? t().dates.removeDate} onPress={onClear} /> : null}
    </>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.md,
  },
  steppers: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  stepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  arrow: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabel: {
    flex: 1,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: {
    width: '86%',
    height: '86%',
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelected: {
    backgroundColor: colors.accent,
  },
  dayPressed: {
    backgroundColor: colors.surfacePressed,
  },
  pair: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
}));
