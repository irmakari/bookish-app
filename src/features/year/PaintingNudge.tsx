import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, ListRow, Sheet } from '@/components/ui';
import { daysOfMonth, monthNames, paintedDays, readOn, TODAY } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { spacing, themed } from '@/theme';

import { PaintingCanvas, PaintingPicker } from './MonthPainting';
import { choosePainting, useHasChosen, usePaintings } from './paintingChoice';
import { t } from '@/i18n';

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
  const painted = paintedDays(year, month);
  const complete = painted === days.length;
  const readToday = readOn(TODAY);
  // Held while the sheet is open, so picking does not turn the row back
  // under it.
  const asking = picking || (!chosen && painted === 0);

  const name = monthNames[month];
  const s = t().painting;
  const line = complete
    ? s.lineComplete
    : painted === 0
      ? s.lineStart
      : readToday
        ? s.lineToday(painted, days.length)
        : s.lineNext(painted, days.length);

  const thumb = <PaintingCanvas painting={painting} days={days.length} painted={painted} width={THUMB} small label="" />;

  return (
    <>
      {asking ? (
        <ListRow
          bare
          leading={thumb}
          title={s.pickTitle(name)}
          subtitle={s.pickBody}
          subtitleLines={2}
          onPress={() => setPicking(true)}
        />
      ) : (
        <ListRow
          bare
          leading={thumb}
          title={complete ? s.complete(name) : s.finish(name)}
          subtitle={line}
          accessibilityLabel={s.a11y(name, painted, days.length)}
          onPress={() => router.push('/painting')}
        />
      )}

      <Sheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={s.sheetTitle(name)}
        subtitle={s.sheetBody}
      >
        <View style={styles.sheet}>
          <PaintingPicker year={year} month={month} />
          <Button
            label={chosen ? s.startChosen : s.startMonth}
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
