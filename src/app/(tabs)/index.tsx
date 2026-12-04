import { router } from 'expo-router';
import { useRef, useState } from 'react';
import type { ScrollView as GestureScrollView } from 'react-native-gesture-handler';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, EmptyState, Icon, IconButton, ListRow, PageHeader, Screen, Section, SectionHeader, Tabs, Text } from '@/components/ui';
import { type BookStatus, progress, statusLabel } from '@/data/books';
import { monthNames, readingCandle } from '@/data/readingLog';
import { LegacyNotesCard } from '@/features/library/LegacyNotesCard';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { BookCover } from '@/features/book/BookCover';
import { postitColoursByBook, useFeedState } from '@/features/feed/feedStore';
import { Bookcase } from '@/features/shelf/Bookcase';
import { Decor, type DecorKind, decorLabel } from '@/features/shelf/decor';
import { addDecor, addPainting, arrangeShelf, removeEntry, resetShelf, useArrangement } from '@/features/shelf/shelfStore';
import { useDustyCount } from '@/features/shelf/dustStore';
import { useFinishedPaintings } from '@/features/year/finishedPaintings';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { PaintingNudge } from '@/features/year/PaintingNudge';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';

const filters: (BookStatus | null)[] = [null, 'reading', 'tbr', 'read', 'dnf'];
const decorKinds: DecorKind[] = [
  'plant',
  'candle',
  'cat',
  'tabby',
  'ginger',
  'blackcat',
  'tuxedo',
  'coffee',
  'ivy',
  'globe',
  'hourglass',
  'inkwell',
  'glasses',
  'snowglobe',
  'nazar',
  'mug',
  'frame',
];

export default function ShelfScreen() {
  // Drawn again when the day turns over.
  useToday();
  const [filter, setFilter] = useState<BookStatus | null>(null);
  const [lit, setLit] = useState(true);
  const [editing, setEditing] = useState(false);
  const scrollRef = useRef<GestureScrollView>(null);
  const entries = useArrangement();
  const library = useLibrary();
  // Friends' post-its on these books show as tabs on their spines.
  const social = useFeedState();
  const books = myBooks();
  const dusty = useDustyCount(books);
  const finished = useFinishedPaintings();
  const hung = entries.flatMap((entry) => (typeof entry === 'object' && 'painting' in entry ? [entry.painting] : []));
  const reading = books
    .filter((book) => book.status === 'reading')
    .sort((a, b) => a.idleDays - b.idleDays);
  const current = reading[0];

  return (
    <Screen scroll scrollRef={scrollRef} contentStyle={styles.content}>
      <PageHeader
        eyebrow="Kitaplığın"
        title="Rafım"
        subtitle={`${books.length} kitap · ${reading.length} tanesi okunuyor`}
        actions={
          <>
            <IconButton
              plain
              icon="lamp"
              filled={lit}
              label={lit ? 'Işıkları kapat' : 'Işıkları aç'}
              onPress={() => setLit(!lit)}
            />
            <IconButton
              plain
              icon={editing ? 'check' : 'edit'}
              label={editing ? 'Düzenlemeyi bitir' : 'Rafı düzenle'}
              onPress={() => {
                setEditing(!editing);
                setFilter(null);
              }}
            />
          </>
        }
      />

      {editing ? null : <LegacyNotesCard />}

      {!current && !editing && books.length > 0 ? (
        <ListRow
          bare
          leading={<Icon name="bookmark" size={20} color="textSecondary" />}
          title="Şu an bir kitap okumuyorsun"
          subtitle="Okuyacaklarından birini seç; ayracı sırtında görünsün."
          onPress={() => setFilter('tbr')}
        />
      ) : null}

      {books.length === 0 && library.loaded && !editing ? (
        <EmptyState
          title="Rafın seni bekliyor"
          body="İlk kitabını ekle; sırtı kapağından, kalınlığı sayfa sayısından gelsin."
          action={{ label: 'Kitap ekle', onPress: () => router.navigate('/add') }}
        />
      ) : null}

      {editing ? (
        <View style={styles.editHint}>
          <Icon name="sparkle" size={18} color="textSecondary" />
          <Text variant="small" color="textSecondary" style={styles.editHintText}>
            Süs ekle ya da kaldır. Kitapları düzenleme modu olmadan da basılı tutup istediğin rafa sürükleyebilirsin.
          </Text>
        </View>
      ) : null}

      {editing ? null : (
        <Tabs
          options={filters.map((value) => ({ value, label: value ? statusLabel[value] : 'Tümü' }))}
          value={filter}
          onChange={setFilter}
        />
      )}

      <Bookcase
        entries={entries}
        notes={postitColoursByBook(social)}
        filter={filter}
        lit={lit}
        editing={editing}
        onArrange={arrangeShelf}
        onRemove={removeEntry}
        scrollRef={scrollRef}
        candle={readingCandle()}
      />

      {/* What is being read, under the shelf: slim rows, the ribbon on the
          spine already marks them on the shelf itself. */}
      {reading.length && !editing ? (
        <Section title="Şu an okuyorsun" style={styles.readingList}>
          {reading.map((book) => {
            const pct = Math.round(progress(book) * 100);
            return (
              <Pressable
                key={book.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })}
                style={({ pressed }) => [styles.readingRow, pressed && styles.nudgePressed]}
              >
                <BookCover book={book} width={40} />
                <View style={styles.readingText}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {book.title}
                  </Text>
                  <View style={styles.progressTrack}>
                    <View style={[styles.progressFill, { width: `${pct}%` }]} />
                  </View>
                  <Text variant="caption" color="textSecondary">
                    s. {book.page} / {book.pages} · %{pct}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${book.title} okumaya devam et`}
                  hitSlop={8}
                  onPress={() => router.push({ pathname: '/session/[id]', params: { id: book.id } })}
                  style={({ pressed }) => [styles.continue, pressed && styles.nudgePressed]}
                >
                  <Text variant="label" color="textOnAccent">
                    Devam
                  </Text>
                </Pressable>
              </Pressable>
            );
          })}
        </Section>
      ) : null}

      {editing ? null : <PaintingNudge />}

      {editing ? (
        <View style={styles.tray}>
          <SectionHeader title="Süs ekle" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipsScroller}
            contentContainerStyle={styles.trayItems}
          >
            {decorKinds.map((kind) => (
              <Pressable
                key={kind}
                accessibilityRole="button"
                accessibilityLabel={`${decorLabel[kind]} ekle`}
                onPress={() => addDecor(kind)}
                style={({ pressed }) => [styles.trayItem, pressed && styles.nudgePressed]}
              >
                <View style={styles.trayArt}>
                  <Decor kind={kind} lit edge={false} />
                </View>
                <Text variant="caption" color="textSecondary">
                  {decorLabel[kind]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          {/* Paintings are earned, not picked: a month read every day gives
              its own to stand on the shelf. */}
          <SectionHeader title="Tablolarım" />
          {finished.length ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipsScroller}
              contentContainerStyle={styles.trayItems}
            >
              {finished.map(({ painting, year, month }) => {
                const onShelf = hung.includes(painting.id);
                return (
                  <Pressable
                    key={painting.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${painting.title} tablosunu rafa koy`}
                    accessibilityState={{ disabled: onShelf }}
                    disabled={onShelf}
                    onPress={() => addPainting(painting.id)}
                    style={({ pressed }) => [styles.trayItem, pressed && styles.nudgePressed, onShelf && styles.trayOnShelf]}
                  >
                    <View style={styles.trayPainting}>
                      <PaintingCanvas painting={painting} days={31} painted={31} width={58} small label="" />
                    </View>
                    <Text variant="caption" color="textSecondary">
                      {onShelf ? 'Rafta' : `${monthNames[month]} ${year}`}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : (
            <Text variant="small" color="textSecondary">
              Bir ayı her gün okuyunca o ayın tablosu burada belirir; rafına koyabilirsin.
            </Text>
          )}
          <Button variant="quiet" label="Varsayılan düzene dön" onPress={() => resetShelf(books.map((book) => book.id))} />
        </View>
      ) : null}

      {dusty > 0 && !editing ? (
        <ListRow
          bare
          leading={<Icon name="book" size={20} color="textSecondary" />}
          title="Rafında toz birikiyor"
          subtitle={`${dusty} kitap iki aydan uzun süredir seni bekliyor. Birini açınca tozu silinir.`}
          onPress={() => setFilter('tbr')}
        />
      ) : null}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  progressTrack: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  chipsScroller: {
    // A horizontal scroller would otherwise stretch to fill the page's height.
    flexGrow: 0,
    marginHorizontal: -spacing.screen,
    marginBottom: -spacing.sm,
  },
  editHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
    marginBottom: -spacing.sm,
  },
  editHintText: {
    flex: 1,
  },
  tray: {
    gap: spacing.md,
  },
  trayItems: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  trayItem: {
    width: 96,
    height: 128,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingBottom: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  trayPainting: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  trayOnShelf: {
    opacity: 0.45,
  },
  trayArt: {
    flex: 1,
    justifyContent: 'flex-end',
    transform: [{ scale: 0.85 }],
  },
  readingList: {
    // The rows bring their own vertical padding.
    gap: 0,
  },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  readingText: {
    flex: 1,
    gap: 4,
  },
  continue: {
    height: 34,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    justifyContent: 'center',
  },
  nudgePressed: {
    backgroundColor: colors.surfacePressed,
  },
}));
