import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { BackButton, Card, ListGroup, ListRow, PageHeader, Screen, Section, StatTile, Text } from '@/components/ui';
import { everyFinish } from '@/data/stats';
import { monthNames } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { Decor, decorLabel } from '@/features/shelf/decor';
import { decorKinds } from '@/features/shelf/decorKinds';
import { shelfItems } from '@/features/shelf/layout';
import { useArrangement } from '@/features/shelf/shelfStore';
import { useFinishedPaintings } from '@/features/year/finishedPaintings';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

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
      <PageHeader eyebrow={t().inventory.eyebrow} title={t().inventory.title} subtitle={t().inventory.subtitle} />

      <Section title={t().inventory.onShelfNow}>
        <View style={styles.tiles}>
          <StatTile value={String(booksOnShelf)} label={t().inventory.books(booksOnShelf)} />
          <StatTile value={String(decorOnShelf.length)} label={t().inventory.decorations(decorOnShelf.length)} />
          <StatTile value={String(paintingsOnShelf.size)} label={t().inventory.paintings(paintingsOnShelf.size)} />
        </View>
      </Section>

      <Section title={t().inventory.decor} note={t().inventory.decorNote(decorKinds.length)}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroller} contentContainerStyle={styles.row}>
          {decorKinds.map((kind) => {
            const count = decorOnShelf.filter((placed) => placed === kind).length;
            return (
              <View key={kind} style={styles.item} accessible accessibilityLabel={`${decorLabel[kind]}${count ? t().inventory.onShelfSuffix : ''}`}>
                <View style={styles.art}>
                  <Decor kind={kind} lit edge={false} />
                </View>
                <Text variant="caption" color={count ? 'text' : 'textSecondary'} numberOfLines={1}>
                  {decorLabel[kind]}
                </Text>
                <Text variant="caption" color={count ? 'accent' : 'textMuted'}>
                  {count ? (count > 1 ? t().inventory.onShelfTimes(count) : t().inventory.onShelf) : t().inventory.inBox}
                </Text>
              </View>
            );
          })}
        </ScrollView>
        <Text variant="small" color="textSecondary">
          {t().inventory.arrangeHint}
        </Text>
      </Section>

      <Section title={t().inventory.paintingsTitle} note={paintings.length ? t().inventory.complete(paintings.length) : undefined}>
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
                  {paintingsOnShelf.has(painting.id) ? t().inventory.onShelf : t().inventory.inBox}
                </Text>
              </View>
            ))}
          </ScrollView>
        ) : (
          <Card>
            <Text variant="small" color="textSecondary">
              {t().inventory.noPaintings}
            </Text>
          </Card>
        )}
      </Section>

      <ListGroup>
        <ListRow leading="photo" title={t().art.collection} subtitle={t().inventory.galleryHint} onPress={() => router.push('/gallery')} />
        <ListRow
          leading="star"
          title={t().inventory.stamps}
          subtitle={stamps.length ? t().inventory.stampsHint(stamps.length) : t().inventory.firstStamp}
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
