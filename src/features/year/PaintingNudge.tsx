import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, ListRow, Sheet } from '@/components/ui';
import { daysOfMonth, monthNames, TODAY } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { spacing, themed } from '@/theme';

import { PaintingCanvas, PaintingPicker } from './MonthPainting';
import { choosePainting, useHasChosen, usePaintings } from './paintingChoice';

const THUMB = 46;

// This month's painting as one row, for the shelf page: how far it is
// painted, and a way through to it. Until the month's first piece is set,
// and while no painting has been picked for it, it asks which painting to
// start the month with instead.
export function PaintingNudge() {
  useLibrary();
  const [picking, setPicking] = useState(false);
  const year = Number(TODAY.slice(0, 4));
  const month = Number(TODAY.slice(5, 7)) - 1;
  const painting = usePaintings()(year, month);
  const chosen = useHasChosen(year, month);

  const days = daysOfMonth(year, month);
  const painted = days.filter((day) => day.sessions.length > 0).length;
  const complete = painted === days.length;
  const readToday = days.some((day) => day.date === TODAY && day.sessions.length > 0);
  // Held while the sheet is open, so picking does not turn the row back
  // under it.
  const asking = picking || (!chosen && painted === 0);

  const name = monthNames[month];
  const line = complete
    ? 'Bu ay her gün okudun. Tablonu rafına koyabilirsin.'
    : painted === 0
      ? 'Okuduğun her gün tablonun bir parçası boyanır.'
      : readToday
        ? `${painted} / ${days.length} parça boyandı. Bugünün parçası yerinde.`
        : `${painted} / ${days.length} parça boyandı. Bugün okursan sıradaki boyanır.`;

  const thumb = <PaintingCanvas painting={painting} days={days.length} painted={painted} width={THUMB} small label="" />;

  return (
    <>
      {asking ? (
        <ListRow
          bare
          leading={thumb}
          title={`${name} tablonu seç`}
          subtitle="Bu ay hangi tabloyla başlamak istersin? Ayın tablosu ya da özel bir tablo."
          subtitleLines={2}
          onPress={() => setPicking(true)}
        />
      ) : (
        <ListRow
          bare
          leading={thumb}
          title={complete ? `${name} tablon tamamlandı` : `${name} tablonu tamamla`}
          subtitle={line}
          accessibilityLabel={`${name} tablosu, ${days.length} parçadan ${painted} tanesi boyandı`}
          onPress={() => router.push('/painting')}
        />
      )}

      <Sheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={`${name} tablosu`}
        subtitle="Okuduğun her gün seçtiğin tablonun bir parçası boyanır. Ay içinde de değiştirebilirsin."
      >
        <View style={styles.sheet}>
          <PaintingPicker year={year} month={month} />
          <Button
            label={chosen ? 'Bu tabloyla başla' : 'Ayın tablosuyla başla'}
            onPress={() => {
              if (!chosen) choosePainting(year, month, null);
              setPicking(false);
            }}
          />
        </View>
      </Sheet>
    </>
  );
}

const styles = themed(() => ({
  sheet: {
    gap: spacing.xl,
  },
}));
