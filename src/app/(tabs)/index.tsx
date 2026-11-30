import { router } from 'expo-router';
import { useRef, useState } from 'react';
import type { ScrollView as GestureScrollView } from 'react-native-gesture-handler';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Chip, Icon, IconButton, Screen, Text } from '@/components/ui';
import { type BookStatus, progress, statusLabel } from '@/data/books';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { BookCover } from '@/features/book/BookCover';
import { Bookcase } from '@/features/shelf/Bookcase';
import { Decor, type DecorKind, decorLabel } from '@/features/shelf/decor';
import { addDecor, moveEntry, removeEntry, resetShelf, useArrangement } from '@/features/shelf/shelfStore';
import { useDustyCount } from '@/features/shelf/dustStore';
import { colors, radii, spacing, themed } from '@/theme';

const filters: (BookStatus | null)[] = [null, 'reading', 'tbr', 'read', 'dnf'];
const decorKinds: DecorKind[] = ['plant', 'candle', 'globe', 'cat', 'mug', 'frame'];

export default function ShelfScreen() {
  const [filter, setFilter] = useState<BookStatus | null>(null);
  const [lit, setLit] = useState(true);
  const [editing, setEditing] = useState(false);
  const scrollRef = useRef<GestureScrollView>(null);
  const entries = useArrangement();
  useLibrary();
  const books = myBooks();
  const dusty = useDustyCount(books);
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

      {current && !editing ? (
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <BookCover book={current} width={78} />
            <View style={styles.heroBody}>
              <Text variant="eyebrow" color="heroTextSecondary">
                Şu an okuyorsun
              </Text>
              <Text variant="bookTitleSmall" color="heroText" numberOfLines={2}>
                {current.title}
              </Text>
              <Text variant="small" color="heroTextSecondary">
                {current.author}
              </Text>
              <View style={styles.progressTrack}>
                <View style={[styles.progressFill, { width: `${Math.round(progress(current) * 100)}%` }]} />
              </View>
              <Text variant="caption" color="heroTextSecondary">
                s. {current.page} / {current.pages} · %{Math.round(progress(current) * 100)}
              </Text>
            </View>
          </View>
          <Button
            variant="hero"
            label="Okumaya devam"
            onPress={() => router.push({ pathname: '/session/[id]', params: { id: current.id } })}
          />
        </View>
      ) : null}

      {!current && !editing && books.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setFilter('tbr')}
          style={({ pressed }) => [styles.nudge, pressed && styles.nudgePressed]}
        >
          <View style={styles.nudgeIcon}>
            <Icon name="bookmark" size={18} color="textSecondary" />
          </View>
          <View style={styles.nudgeText}>
            <Text variant="bodyStrong">Şu an bir kitap okumuyorsun</Text>
            <Text variant="small" color="textSecondary">
              Okuyacaklarından birini seç; ayracı sırtında görünsün.
            </Text>
          </View>
          <Icon name="chevronRight" size={18} color="textMuted" />
        </Pressable>
      ) : null}

      {books.length === 0 && !editing ? (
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
            Süs ekle ya da kaldır. Kitapları düzenleme modu olmadan da basılı tutup sürükleyebilirsin.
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
        onMove={moveEntry}
        onRemove={removeEntry}
        scrollRef={scrollRef}
      />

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
                  <Decor kind={kind} lit />
                </View>
                <Text variant="caption" color="textSecondary">
                  {decorLabel[kind]}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
          <Button variant="quiet" label="Varsayılan düzene dön" onPress={resetShelf} />
        </View>
      ) : null}

      {dusty > 0 && !editing ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setFilter('tbr')}
          style={({ pressed }) => [styles.nudge, pressed && styles.nudgePressed]}
        >
          <View style={styles.nudgeIcon}>
            <Icon name="book" size={18} color="textSecondary" />
          </View>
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
  hero: {
    gap: spacing.xl - 4,
    padding: spacing.xl - 4,
    borderRadius: radii.frame,
    backgroundColor: colors.hero,
  },
  heroRow: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  heroBody: {
    flex: 1,
    gap: 4,
    justifyContent: 'center',
  },
  progressTrack: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0,0,0,0.1)',
    overflow: 'hidden',
    marginTop: spacing.sm,
    marginBottom: 2,
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.heroAction,
  },
  chipsScroller: {
    marginHorizontal: -spacing.screen,
    marginBottom: -spacing.sm,
  },
  chips: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  emptyShelf: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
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
  trayArt: {
    flex: 1,
    justifyContent: 'flex-end',
    transform: [{ scale: 0.85 }],
  },
  nudge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.frame,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderColor: colors.border,
  },
  nudgePressed: {
    backgroundColor: colors.surfacePressed,
  },
  nudgeIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nudgeText: {
    flex: 1,
    gap: 2,
  },
}));
