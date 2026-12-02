import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, EmptyState, IconButton, ListRow, PageHeader, Screen, Section, StarRating, Tabs, Text } from '@/components/ui';
import { currentPeriod, everyRating, inPeriod, type Period, periodLabel, stepPeriod } from '@/data/stats';
import { BookCover } from '@/features/book/BookCover';
import { useLibrary } from '@/features/library/libraryStore';
import { useToday } from '@/lib/today';
import { spacing, themed } from '@/theme';

const kinds: { value: Period['kind']; label: string }[] = [
  { value: 'month', label: 'Ay' },
  { value: 'year', label: 'Yıl' },
  { value: 'all', label: 'Tüm zamanlar' },
];

// Every book the reader gave stars to, for a month, a year or all time,
// gathered under how many stars it got.
export default function RatingsScreen() {
  // Drawn again when the day turns over.
  useToday();
  useLibrary();
  const [period, setPeriod] = useState<Period>(currentPeriod('month'));
  const rated = everyRating().filter((item) => inPeriod(item.date, period));
  const average = rated.length ? rated.reduce((sum, item) => sum + item.rating, 0) / rated.length : 0;
  const back = stepPeriod(period, -1);
  const forward = stepPeriod(period, 1);

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow="Okuduklarına verdiğin"
        title="Puanların"
        subtitle={
          rated.length
            ? `${rated.length} kitap · ortalama ${average.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} yıldız`
            : undefined
        }
      />

      <Tabs options={kinds} value={period.kind} onChange={(kind) => setPeriod(currentPeriod(kind))} />

      {period.kind === 'all' ? null : (
        <View style={styles.stepper}>
          {back ? (
            <IconButton plain icon="chevronLeft" label="Önceki" onPress={() => setPeriod(back)} />
          ) : (
            <View style={styles.stepSpace} />
          )}
          <Text variant="heading" accessibilityLiveRegion="polite">
            {periodLabel(period)}
          </Text>
          {forward ? (
            <IconButton plain icon="chevronRight" label="Sonraki" onPress={() => setPeriod(forward)} />
          ) : (
            <View style={styles.stepSpace} />
          )}
        </View>
      )}

      {rated.length === 0 ? (
        <EmptyState
          title="Bu dönemde puan yok"
          body="Bir kitaba yıldız verdiğinde, onu okuduğun ayın altında burada görünür."
        />
      ) : (
        [5, 4, 3, 2, 1].map((stars) => {
          const books = rated.filter((item) => Math.round(item.rating) === stars);
          if (!books.length) return null;
          return (
            <Section key={stars} title={`${stars} yıldız`} note={`${books.length} kitap`}>
              <View>
                {books.map((item) => (
                  <ListRow
                    key={item.book.id}
                    bare
                    leading={<BookCover book={item.book} width={40} />}
                    title={item.book.title}
                    subtitle={item.book.author}
                    trailing={<StarRating value={item.rating} size={12} />}
                    onPress={() => router.push({ pathname: '/book/[id]', params: { id: item.book.id, closed: '1' } })}
                  />
                ))}
              </View>
            </Section>
          );
        })
      )}
    </Screen>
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
    marginTop: -spacing.md,
  },
  stepSpace: {
    width: 40,
  },
}));
