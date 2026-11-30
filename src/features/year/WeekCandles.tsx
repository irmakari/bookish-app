import { View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Text } from '@/components/ui';
import { currentStreak, longestStreak, readToday, thisWeek, weekdayInitials } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { colors, spacing, themed } from '@/theme';

// This week as seven small candles: lit on days with reading, out on days
// without, and only drawn in outline for days still to come.
export function WeekCandles() {
  useLibrary();
  const week = thisWeek();
  const streak = currentStreak();
  const best = longestStreak();
  const today = readToday();

  const headline =
    today && streak > 1
      ? `${streak} gündür yanıyor`
      : today
        ? 'Bugün yandı'
        : streak > 0
          ? `${streak} günlük mumun bekliyor`
          : 'Mum söndü';
  const line = today
    ? best > streak
      ? `En uzun serin ${best} gün.`
      : 'Bu senin en uzun serin.'
    : streak > 0
      ? 'Bugün bir sayfa okursan sönmez.'
      : 'Ceza yok; bir sayfa okuyunca yeniden yanar.';

  return (
    <View style={styles.root}>
      <View style={styles.head}>
        <Text variant="eyebrow" color="textSecondary">
          Okuma mumu
        </Text>
        <Text variant="heading">{headline}</Text>
        <Text variant="small" color="textSecondary">
          {line}
        </Text>
      </View>
      <View style={styles.row}>
        {week.map((day, index) => (
          <View key={day.date} style={styles.day}>
            <MiniCandle state={day.future ? 'future' : day.read ? 'lit' : 'out'} />
            <Text variant="caption" color={day.today ? 'text' : 'textMuted'}>
              {weekdayInitials[index]}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function MiniCandle({ state }: { state: 'lit' | 'out' | 'future' }) {
  const wax = state === 'future' ? 'none' : '#F1E6D2';
  const outline = state === 'future' ? colors.borderStrong : 'none';
  return (
    <Svg width={24} height={44} viewBox="0 0 24 44">
      {state === 'lit' ? (
        <>
          <Circle cx={12} cy={9} r={8} fill={colors.bulb} opacity={0.3} />
          <Path d="M12 2 C 15 6, 15 10, 12 12 C 9 10, 9 6, 12 2Z" fill="#F4B544" />
          <Path d="M12 6.5 C 13.2 8, 13.2 10, 12 11 C 10.8 10, 10.8 8, 12 6.5Z" fill="#FFF1C9" />
        </>
      ) : null}
      {state === 'out' ? (
        <Path d="M12 11 C 10 8, 14 6, 12 3" stroke={colors.textMuted} strokeWidth={1} fill="none" opacity={0.5} strokeLinecap="round" />
      ) : null}
      <Path d="M12 12 V15" stroke={state === 'future' ? colors.borderStrong : '#3A2A20'} strokeWidth={1.2} />
      <Rect
        x={6}
        y={15}
        width={12}
        height={22}
        rx={1.5}
        fill={wax}
        stroke={outline}
        strokeDasharray={state === 'future' ? '2 2' : undefined}
        opacity={state === 'out' ? 0.75 : 1}
      />
      <Rect x={3} y={37} width={18} height={5} rx={2} fill={state === 'future' ? 'none' : '#B08A4E'} stroke={outline} />
    </Svg>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.lg,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  head: {
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  day: {
    alignItems: 'center',
    gap: 4,
  },
}));
