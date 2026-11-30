import { router } from 'expo-router';
import { useRef, useState } from 'react';
import type { ScrollView as GestureScrollView } from 'react-native-gesture-handler';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, Chip, Icon, IconButton, Screen, Text } from '@/components/ui';
import { type BookStatus, progress, statusLabel } from '@/data/books';
import { currentStreak, monthNames, readToday } from '@/data/readingLog';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { BookCover } from '@/features/book/BookCover';
import { Bookcase } from '@/features/shelf/Bookcase';
import { Decor, type DecorKind, decorLabel } from '@/features/shelf/decor';
import { addDecor, addPainting, arrangeShelf, removeEntry, resetShelf, useArrangement } from '@/features/shelf/shelfStore';
import { useDustyCount } from '@/features/shelf/dustStore';
import { useFinishedPaintings } from '@/features/year/finishedPaintings';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { PaintingNudge } from '@/features/year/PaintingNudge';
import { colors, radii, spacing, themed } from '@/theme';

const filters: (BookStatus | null)[] = [null, 'reading', 'tbr', 'read', 'dnf'];
const decorKinds: DecorKind[] = [
  'plant',
  'candle',
  'cat',
  'tabby',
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
  const [filter, setFilter] = useState<BookStatus | null>(null);
  const [lit, setLit] = useState(true);
  const [editing, setEditing] = useState(false);
  const scrollRef = useRef<GestureScrollView>(null);
  const entries = useArrangement();
  const library = useLibrary();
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
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="eyebrow" color="textSecondary">
            Kitaplığın
          </Text>
          <Text variant="display" accessibilityRole="header">
            Rafım
          </Text>
          <Text variant="small" color="textSecondary">
            {books.length} kitap · {reading.length} tanesi okunuyor
          </Text>
        </View>
        <View style={styles.headerActions}>
          <IconButton icon={lit ? 'sparkle' : 'moon'} label={lit ? 'Işıkları kapat' : 'Işıkları aç'} onPress={() => setLit(!lit)} />
          <IconButton
            icon={editing ? 'check' : 'edit'}
            label={editing ? 'Düzenlemeyi bitir' : 'Rafı düzenle'}
            onPress={() => {
              setEditing(!editing);
              setFilter(null);
            }}
          />
        </View>
      </View>

      {!current && !editing && books.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setFilter('tbr')}
          style={({ pressed }) => [styles.nudge, pressed && styles.nudgePressed]}
        >
          <Icon name="bookmark" size={20} color="textSecondary" />
          <View style={styles.nudgeText}>
            <Text variant="bodyStrong">Şu an bir kitap okumuyorsun</Text>
            <Text variant="small" color="textSecondary">
              Okuyacaklarından birini seç; ayracı sırtında görünsün.
            </Text>
          </View>
          <Icon name="chevronRight" size={18} color="textMuted" />
        </Pressable>
      ) : null}

      {books.length === 0 && library.loaded && !editing ? (
        <View style={styles.emptyShelf}>
          <Text variant="heading" align="center">
            Rafın seni bekliyor
          </Text>
          <Text color="textSecondary" align="center">
            İlk kitabını ekle; sırtı kapağından, kalınlığı sayfa sayısından gelsin.
          </Text>
          <Button label="Kitap ekle" onPress={() => router.push('/add')} />
        </View>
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
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroller}
        contentContainerStyle={styles.chips}
      >
        {filters.map((value) => (
          <Chip
            key={value ?? 'all'}
            label={value ? statusLabel[value] : 'Tümü'}
            selected={filter === value}
            onPress={() => setFilter(value)}
          />
        ))}
      </ScrollView>
      )}

      <Bookcase
        entries={entries}
        filter={filter}
        lit={lit}
        editing={editing}
        onArrange={arrangeShelf}
        onRemove={removeEntry}
        scrollRef={scrollRef}
        candle={{ streak: currentStreak(), litToday: readToday() }}
      />

      {/* What is being read, under the shelf: slim rows, the ribbon on the
          spine already marks them on the shelf itself. */}
      {reading.length && !editing ? (
        <View style={styles.readingList}>
          <Text variant="eyebrow" color="textSecondary">
            Şu an okuyorsun
          </Text>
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
        </View>
      ) : null}

      {editing ? null : <PaintingNudge />}

      {editing ? (
        <View style={styles.tray}>
          <Text variant="eyebrow" color="textSecondary">
            Süs ekle
          </Text>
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
          <Text variant="eyebrow" color="textSecondary">
            Tablolarım
          </Text>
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
        <Pressable
          accessibilityRole="button"
          onPress={() => setFilter('tbr')}
          style={({ pressed }) => [styles.nudge, pressed && styles.nudgePressed]}
        >
          <Icon name="book" size={20} color="textSecondary" />
          <View style={styles.nudgeText}>
            <Text variant="bodyStrong">Rafında toz birikiyor</Text>
            <Text variant="small" color="textSecondary">
              {dusty} kitap iki aydan uzun süredir seni bekliyor. Birini açınca tozu silinir.
            </Text>
          </View>
          <Icon name="chevronRight" size={18} color="textMuted" />
        </Pressable>
      ) : null}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  headerText: {
    gap: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.sm,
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
  chips: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  emptyShelf: {
    gap: spacing.md,
    paddingVertical: spacing.lg,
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
    gap: spacing.xs,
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
  nudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  nudgePressed: {
    backgroundColor: colors.surfacePressed,
  },
  nudgeText: {
    flex: 1,
    gap: 2,
  },
}));
