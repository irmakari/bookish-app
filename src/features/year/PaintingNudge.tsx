import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { daysOfMonth, monthNames, TODAY } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { colors, spacing, themed } from '@/theme';

import { PaintingCanvas } from './MonthPainting';
import { usePaintings } from './paintingChoice';

const THUMB = 46;

// This month's painting as one row, for the shelf page: how far it is
// painted, and a way through to it.
export function PaintingNudge() {
  useLibrary();
  const year = Number(TODAY.slice(0, 4));
  const month = Number(TODAY.slice(5, 7)) - 1;
  const painting = usePaintings()(year, month);

  const days = daysOfMonth(year, month);
  const painted = days.filter((day) => day.sessions.length > 0).length;
  const complete = painted === days.length;
  const readToday = days.some((day) => day.date === TODAY && day.sessions.length > 0);

  const name = monthNames[month];
  const line = complete
    ? 'Bu ay her gün okudun. Tablonu rafına koyabilirsin.'
    : painted === 0
      ? 'Okuduğun her gün tablonun bir parçası boyanır.'
      : readToday
        ? `${painted} / ${days.length} parça boyandı. Bugünün parçası yerinde.`
        : `${painted} / ${days.length} parça boyandı. Bugün okursan sıradaki boyanır.`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name} tablosu, ${days.length} parçadan ${painted} tanesi boyandı`}
      onPress={() => router.push({ pathname: '/calendar', params: { view: 'painting' } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <PaintingCanvas painting={painting} days={days.length} painted={painted} width={THUMB} small label="" />
      <View style={styles.text}>
        <Text variant="bodyStrong">{complete ? `${name} tablon tamamlandı` : `${name} tablonu tamamla`}</Text>
        <Text variant="small" color="textSecondary">
          {line}
        </Text>
      </View>
      <Icon name="chevronRight" size={18} color="textMuted" />
    </Pressable>
  );
}

const styles = themed(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    backgroundColor: colors.surfacePressed,
  },
  text: {
    flex: 1,
    gap: 2,
  },
}));
