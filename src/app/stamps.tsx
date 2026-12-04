import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { BackButton, EmptyState, PageHeader, Screen, Section, Tabs } from '@/components/ui';
import { everyFinish, type Finished } from '@/data/stats';
import { useLibrary } from '@/features/library/libraryStore';
import { Stamp } from '@/features/stats/Stamp';
import { useToday } from '@/lib/today';
import { contentColumn, spacing, themed } from '@/theme';

type Order = 'date' | 'rating' | 'pages';

const PER_ROW = 3;

// The whole stamp collection, laid out in order: by when each book was
// finished (a sheet per year), by the stars it got, or by how long it was.
export default function StampsScreen() {
  // Drawn again when the day turns over.
  useToday();
  useLibrary();
  const [order, setOrder] = useState<Order>('date');
  const screen = useWindowDimensions();
  const column = Math.min(screen.width, contentColumn.maxWidth) - spacing.screen * 2;
  const width = Math.floor((column - spacing.md * (PER_ROW - 1)) / PER_ROW);

  const finished = everyFinish().reverse();
  const pages = finished.reduce((sum, finish) => sum + finish.book.pages, 0);

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow="Pul koleksiyonun"
        title={`${finished.length} pul`}
        subtitle={finished.length ? `Kitaplar toplam ${pages.toLocaleString('tr-TR')} sayfa` : undefined}
      />

      {finished.length === 0 ? (
        <EmptyState
          title="Henüz pulun yok"
          body="Bir kitabı bitirdiğinde kapağı buraya pul olarak yapışır."
          action={{ label: 'Rafıma dön', onPress: () => router.navigate('/') }}
        />
      ) : (
        <>
          <Tabs
            options={[
              { value: 'date', label: 'Tarihe göre' },
              { value: 'rating', label: 'Puana göre' },
              { value: 'pages', label: 'Sayfaya göre' },
            ]}
            value={order}
            onChange={setOrder}
          />

          {order === 'date' ? (
            byYear(finished).map(([year, stamps]) => (
              <Section key={year} title={year} note={`${stamps.length} kitap`}>
                <Sheet stamps={stamps} width={width} />
              </Section>
            ))
          ) : (
            <Sheet
              stamps={[...finished].sort((a, b) =>
                order === 'rating' ? (b.rating ?? 0) - (a.rating ?? 0) : b.book.pages - a.book.pages,
              )}
              width={width}
            />
          )}
        </>
      )}
    </Screen>
  );
}

// Newest year first; the input is already newest first.
function byYear(finished: Finished[]): [string, Finished[]][] {
  const years = new Map<string, Finished[]>();
  for (const finish of finished) {
    const year = finish.date.slice(0, 4);
    years.set(year, [...(years.get(year) ?? []), finish]);
  }
  return [...years.entries()];
}

function Sheet({ stamps, width }: { stamps: Finished[]; width: number }) {
  return (
    <View style={styles.sheet}>
      {stamps.map((finish) => (
        <Stamp key={finish.book.id} finish={finish} width={width} />
      ))}
    </View>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  sheet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
}));
