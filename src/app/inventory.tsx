import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { BackButton, Card, ListGroup, ListRow, PageHeader, Screen, Section, StatTile, Text } from '@/components/ui';
import { everyFinish } from '@/data/stats';
import { monthNames } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { Decor, decorLabel } from '@/features/shelf/decor';
import { decorKinds } from '@/features/shelf/DecorTray';
import { shelfItems } from '@/features/shelf/layout';
import { useArrangement } from '@/features/shelf/shelfStore';
import { useFinishedPaintings } from '@/features/year/finishedPaintings';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';

// Everything the reader has gathered, in one place: what stands on their
// shelf right now, the ornaments (all of them free, to put on the shelf
// while arranging it), the paintings earned by reading every day of a
// month, and the stamps of finished books. All read from what is already
// there; nothing here is bought or unlocked.
export default function InventoryScreen() {
  useToday();
  useLibrary();
  const entries = useArrangement();
  const items = shelfItems(entries);
  const paintings = useFinishedPaintings();
  const stamps = everyFinish();

  const booksOnShelf = items.reduce((sum, item) => sum + (item.kind === 'book' ? 1 : item.kind === 'stack' ? item.books.length : 0), 0);
  const decorOnShelf = items.flatMap((item) => (item.kind === 'decor' ? [item.decor] : []));
  const paintingsOnShelf = new Set(items.flatMap((item) => (item.kind === 'painting' ? [item.painting.id] : [])));

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader eyebrow="Envanterin" title="Biriktirdiklerin" subtitle="Rafında duranlar, süslerin, tabloların ve pulların." />

      <Section title="Rafında şimdi">
        <View style={styles.tiles}>
          <StatTile value={String(booksOnShelf)} label="kitap" />
          <StatTile value={String(decorOnShelf.length)} label="süs" />
          <StatTile value={String(paintingsOnShelf.size)} label="tablo" />
        </View>
      </Section>

      <Section title="Süsler" note={`${decorKinds.length} süs, hepsi senin`}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroller} contentContainerStyle={styles.row}>
          {decorKinds.map((kind) => {
            const count = decorOnShelf.filter((placed) => placed === kind).length;
            return (
              <View key={kind} style={styles.item} accessible accessibilityLabel={`${decorLabel[kind]}${count ? ', rafında' : ''}`}>
                <View style={styles.art}>
                  <Decor kind={kind} lit edge={false} />
                </View>
                <Text variant="caption" color={count ? 'text' : 'textSecondary'} numberOfLines={1}>
                  {decorLabel[kind]}
                </Text>
                <Text variant="caption" color={count ? 'accent' : 'textMuted'}>
                  {count ? (count > 1 ? `Rafında ×${count}` : 'Rafında') : 'Kutuda'}
                </Text>
              </View>
            );
          })}
        </ScrollView>
        <Text variant="small" color="textSecondary">
          Rafını düzenlerken istediğini koyup kaldırabilirsin.
        </Text>
      </Section>

      <Section title="Tablolar" note={paintings.length ? `${paintings.length} tamamlandı` : undefined}>
        {paintings.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroller} contentContainerStyle={styles.row}>
            {paintings.map(({ painting, year, month }) => (
              <View key={painting.id} style={styles.item}>
                <View style={styles.art}>
                  <PaintingCanvas painting={painting} days={31} painted={31} width={58} small label="" />
                </View>
                <Text variant="caption" color="textSecondary" numberOfLines={1}>
                  {monthNames[month]} {year}
                </Text>
                <Text variant="caption" color={paintingsOnShelf.has(painting.id) ? 'accent' : 'textMuted'}>
                  {paintingsOnShelf.has(painting.id) ? 'Rafında' : 'Kutuda'}
                </Text>
              </View>
            ))}
          </ScrollView>
        ) : (
          <Card>
            <Text variant="small" color="textSecondary">
              Bir ayı her gün okuyunca o ayın tablosu tamamlanır ve buraya gelir.
            </Text>
          </Card>
        )}
      </Section>

      <ListGroup>
        <ListRow leading="photo" title="Tablo koleksiyonu" subtitle="Her ayın tablosu, yıl yıl" onPress={() => router.push('/gallery')} />
        <ListRow
          leading="star"
          title="Pul koleksiyonu"
          subtitle={stamps.length ? `${stamps.length} pul, bitirdiğin her kitaptan bir tane` : 'Bir kitabı bitirince ilk pulun gelir'}
          onPress={() => router.push('/stamps')}
        />
      </ListGroup>
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  tiles: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  scroller: {
    flexGrow: 0,
    marginHorizontal: -spacing.screen,
  },
  row: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  item: {
    width: 96,
    height: 140,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    paddingBottom: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  art: {
    flex: 1,
    justifyContent: 'flex-end',
    marginBottom: spacing.xs,
    transform: [{ scale: 0.85 }],
  },
}));
