import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { captureRef } from 'react-native-view-shot';

import { Button, Chip, confirm, Icon, type IconName, Sheet, showToast, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { type JournalItem, buildJournal, PAGE_RATIO, paperLabel, placementFor } from '@/features/journal/journalModel';
import { JournalPage } from '@/features/journal/JournalPage';
import { Sticker, stickerKinds, stickerLabel } from '@/features/journal/Sticker';
import { NoteSheet, QuoteSheet } from '@/features/library/editors';
import {
  addPhoto,
  addSticker,
  type Paper,
  type Placement,
  removeJournalItem,
  saveQuote,
  setPaper,
  setPlacement,
  useLibrary,
} from '@/features/library/libraryStore';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

const GAP = 18;
const papers: Paper[] = ['cream', 'lined', 'grid', 'kraft'];

export default function JournalScreen() {
  const { id, add } = useLocalSearchParams<{ id: string; add?: 'note' | 'quote' }>();
  const library = useLibrary();
  const book = bookById(id);
  const entry = library.entries[id];
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const pageWidth = Math.min(Math.round(screen.width * 0.76), 360);
  const interval = pageWidth + GAP;
  const side = (screen.width - pageWidth) / 2;

  const scroll = useRef<ScrollView>(null);
  const pageRefs = useRef(new Map<number, View>());
  const scrollX = useSharedValue(0);
  const [current, setCurrent] = useState(0);
  const [adding, setAdding] = useState(false);
  const [stickers, setStickers] = useState(false);
  const [paperOpen, setPaperOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(add === 'note');
  const [quoteOpen, setQuoteOpen] = useState(add === 'quote');
  const [selected, setSelected] = useState<JournalItem | null>(null);
  const [editNote, setEditNote] = useState<string | null>(null);
  const [editQuote, setEditQuote] = useState<string | null>(null);

  const journal = useMemo(() => {
    const own = bookById(id);
    return own ? buildJournal(own, library.entries[id]) : { paper: 'cream' as Paper, pages: [[]] as JournalItem[][] };
  }, [id, library]);
  const pageCount = journal.pages.length;

  const goTo = useCallback(
    (page: number) => {
      setTimeout(() => scroll.current?.scrollTo({ x: page * interval, animated: true }), 60);
      setCurrent(page);
    },
    [interval],
  );

  // A new thing goes on the page in view; when that page is full, on a fresh one.
  const placeNew = useCallback(
    (itemId: string) => {
      const placement = placementFor(journal, current);
      setPlacement(id, itemId, placement);
      if (placement.page !== current) goTo(placement.page);
    },
    [id, journal, current, goTo],
  );

  // Stable, so the pages' gestures are not rebuilt while one is in use.
  const onMove = useCallback((item: JournalItem, placement: Placement) => setPlacement(id, item.id, placement), [id]);
  const onTap = useCallback((item: JournalItem) => {
    tapFeedback();
    setSelected(item);
  }, [setSelected]);

  if (!book || !entry) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + spacing.lg, paddingHorizontal: spacing.screen }]}>
        <Text variant="heading">Bu kitabın defteri yok</Text>
        <Text color="textSecondary">Kitabı rafına ekleyince defteri açılır.</Text>
        <Button label="Geri dön" onPress={() => router.back()} />
      </View>
    );
  }

  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/book/[id]', params: { id } }));

  const addPicture = async (camera: boolean) => {
    setAdding(false);
    if (camera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        showToast('Kamera izni verilmedi');
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] };
    const result = camera
      ? await ImagePicker.launchCameraAsync(options).catch(() => null)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (!result) {
      showToast('Bu cihazda kamera yok. Galeriden seçebilirsin');
      return;
    }
    if (result.canceled || !result.assets[0]) return;
    const placement = placementFor(journal, current);
    addPhoto(book.id, result.assets[0].uri, placement);
    successFeedback();
    if (placement.page !== current) goTo(placement.page);
  };

  const stick = (kind: (typeof stickerKinds)[number]) => {
    setStickers(false);
    const placement = placementFor(journal, current);
    addSticker(book.id, kind, placement);
    successFeedback();
    if (placement.page !== current) goTo(placement.page);
  };

  const sharePage = async () => {
    const view = pageRefs.current.get(current);
    if (!view) return;
    try {
      const uri = await captureRef(view, { format: 'png', quality: 1, result: 'tmpfile' });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png' });
    } catch {
      showToast('Sayfa paylaşılamadı');
    }
  };

  // Changes the selected thing a little: bigger, smaller, turned, or moved to another page.
  const adjust = (change: Partial<Placement>) => {
    if (!selected) return;
    const next = { ...selected.placement, ...change };
    next.scale = Math.min(2.2, Math.max(0.5, next.scale));
    setPlacement(book.id, selected.id, next);
    setSelected({ ...selected, placement: next } as JournalItem);
    if (change.page !== undefined) {
      setSelected(null);
      goTo(change.page);
    }
  };

  const remove = async () => {
    if (!selected) return;
    const item = selected;
    const label = { note: 'Not', quote: 'Alıntı', photo: 'Fotoğraf', sticker: 'Çıkartma', postit: 'Post-it' }[item.kind];
    if (item.kind !== 'sticker' && !(await confirm(`${label} silinsin mi?`, 'Defterden kalıcı olarak kalkar.', 'Sil'))) return;
    setSelected(null);
    if (item.id.endsWith('-photo')) {
      // A quote's page photo: the quote stays, the photo goes.
      const quote = entry.quotes.find((q) => `${q.id}-photo` === item.id);
      if (quote) saveQuote(book.id, { id: quote.id, text: quote.text, page: quote.page, photoUri: undefined });
    } else {
      removeJournalItem(book.id, item.id);
    }
    showToast(`${label} silindi`);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}>
        <Round icon="close" label="Kapat" onPress={close} />
        <View style={styles.headerText}>
          <Text variant="subheading" numberOfLines={1} align="center">
            {book.title}
          </Text>
          <Text variant="caption" color="textSecondary" align="center">
            Sayfa {current + 1} / {pageCount} · {paperLabel[journal.paper]}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        ref={scroll}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={interval}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: side, alignItems: 'center', gap: GAP }}
        style={styles.carousel}
        scrollEventThrottle={16}
        onScroll={(event) => scrollX.set(event.nativeEvent.contentOffset.x)}
        onMomentumScrollEnd={(event) => setCurrent(Math.round(event.nativeEvent.contentOffset.x / interval))}
      >
        {journal.pages.map((items, index) => (
          <TiltedPage key={index} index={index} interval={interval} scrollX={scrollX} width={pageWidth}>
            <View
              ref={(view) => {
                if (view) pageRefs.current.set(index, view);
                else pageRefs.current.delete(index);
              }}
              collapsable={false}
            >
              <JournalPage
                book={book}
                items={items}
                paper={journal.paper}
                width={pageWidth}
                pageNumber={index + 1}
                onTapItem={onTap}
                onMoveItem={onMove}
                scrollRef={scroll}
                empty={index === 0 ? 'Defterin boş.\n“+” ile not, alıntı,\nfotoğraf ya da çıkartma ekle' : 'Boş sayfa'}
              />
            </View>
          </TiltedPage>
        ))}
      </ScrollView>

      <Text variant="caption" color="textMuted" align="center" style={styles.hint}>
        Dokun: düzenle · Basılı tut: taşı · İki parmak: büyüt ve döndür
      </Text>

      <View style={[styles.toolbar, { paddingBottom: insets.bottom + spacing.md }]}>
        <Round icon="more" label="Kâğıt" onPress={() => setPaperOpen(true)} />
        <Round icon="share" label="Sayfayı paylaş" onPress={sharePage} />
        <Round icon="plus" label="Ekle" onPress={() => setAdding(true)} primary />
      </View>

      <Sheet visible={adding} onClose={() => setAdding(false)} title="Deftere ekle" subtitle={`Sayfa ${current + 1}`}>
        <View style={styles.addGrid}>
          <AddTile icon="edit" label="Not" onPress={() => { setAdding(false); setNoteOpen(true); }} />
          <AddTile icon="quote" label="Alıntı" onPress={() => { setAdding(false); setQuoteOpen(true); }} />
          <AddTile icon="photo" label="Fotoğraf" onPress={() => addPicture(false)} />
          <AddTile icon="camera" label="Kamera" onPress={() => addPicture(true)} />
          <AddTile icon="sparkle" label="Çıkartma" onPress={() => { setAdding(false); setStickers(true); }} />
        </View>
      </Sheet>

      <Sheet visible={stickers} onClose={() => setStickers(false)} title="Çıkartma seç">
        <View style={styles.stickerGrid}>
          {stickerKinds.map((kind) => (
            <Pressable
              key={kind}
              accessibilityRole="button"
              accessibilityLabel={stickerLabel[kind]}
              onPress={() => stick(kind)}
              style={({ pressed }) => [styles.stickerTile, pressed && styles.pressed]}
            >
              <Sticker kind={kind} size={kind === 'cried' || kind === 'favourite' ? 44 : 52} />
            </Pressable>
          ))}
        </View>
      </Sheet>

      <Sheet visible={paperOpen} onClose={() => setPaperOpen(false)} title="Kâğıt" subtitle="Bu kitabın defterinin tüm sayfaları">
        <View style={styles.chips}>
          {papers.map((paper) => (
            <Chip
              key={paper}
              label={paperLabel[paper]}
              selected={journal.paper === paper}
              onPress={() => {
                setPaper(book.id, paper);
                setPaperOpen(false);
              }}
            />
          ))}
        </View>
      </Sheet>

      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected ? itemTitle(selected) : ''}>
        {selected ? (
          <>
            <View style={styles.chips}>
              <Chip label="Küçült" selected={false} onPress={() => adjust({ scale: selected.placement.scale - 0.15 })} />
              <Chip label="Büyüt" selected={false} onPress={() => adjust({ scale: selected.placement.scale + 0.15 })} />
              <Chip label="↺ Döndür" selected={false} onPress={() => adjust({ rot: selected.placement.rot - 8 })} />
              <Chip label="↻ Döndür" selected={false} onPress={() => adjust({ rot: selected.placement.rot + 8 })} />
              {selected.placement.page > 0 ? (
                <Chip label="← Önceki sayfa" selected={false} onPress={() => adjust({ page: selected.placement.page - 1 })} />
              ) : null}
              <Chip label="Sonraki sayfa →" selected={false} onPress={() => adjust({ page: selected.placement.page + 1 })} />
            </View>
            {selected.kind === 'note' ? (
              <Button
                variant="secondary"
                label="Notu düzenle"
                onPress={() => {
                  setEditNote(selected.id);
                  setSelected(null);
                }}
              />
            ) : null}
            {selected.kind === 'quote' ? (
              <>
                <Button
                  variant="secondary"
                  label="Alıntıyı düzenle"
                  onPress={() => {
                    setEditQuote(selected.id);
                    setSelected(null);
                  }}
                />
                <Button
                  variant="secondary"
                  label="Alıntı kartı yap"
                  onPress={() => {
                    setSelected(null);
                    router.push({ pathname: '/quote-card', params: { bookId: book.id, quoteId: selected.id } });
                  }}
                />
                <Button
                  variant="secondary"
                  label="Akışta paylaş"
                  onPress={() => {
                    setSelected(null);
                    router.push({ pathname: '/compose', params: { kind: 'quote', bookId: book.id, quoteId: selected.id } });
                  }}
                />
              </>
            ) : null}
            {selected.kind === 'postit' ? (
              <Text color="textSecondary">{selected.from} bu notu rafına bıraktı. Taşıyabilirsin ama silinemez.</Text>
            ) : (
              <Button variant="quiet" label="Defterden kaldır" onPress={remove} />
            )}
          </>
        ) : null}
      </Sheet>

      <NoteSheet
        book={book}
        note={editNote ? (entry.notes.find((n) => n.id === editNote) ?? null) : null}
        visible={noteOpen || !!editNote}
        onClose={() => {
          setNoteOpen(false);
          setEditNote(null);
        }}
        onSaved={placeNew}
      />
      <QuoteSheet
        book={book}
        quote={editQuote ? (entry.quotes.find((q) => q.id === editQuote) ?? null) : null}
        visible={quoteOpen || !!editQuote}
        onClose={() => {
          setQuoteOpen(false);
          setEditQuote(null);
        }}
        onSaved={placeNew}
      />
    </View>
  );
}

function itemTitle(item: JournalItem): string {
  return { note: 'Not', quote: 'Alıntı', photo: 'Fotoğraf', sticker: 'Çıkartma', postit: 'Post-it' }[item.kind];
}

// Pages either side of the one in view lean away and shrink, like a book
// fanned open.
function TiltedPage({
  index,
  interval,
  scrollX,
  width,
  children,
}: {
  index: number;
  interval: number;
  scrollX: SharedValue<number>;
  width: number;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    const offset = (scrollX.value - index * interval) / interval;
    const clamped = Math.max(-1.5, Math.min(1.5, offset));
    return {
      zIndex: Math.round(10 - Math.abs(offset) * 5),
      transform: [
        { perspective: 1100 },
        { translateX: interpolate(clamped, [-1.5, 0, 1.5], [-width * 0.42, 0, width * 0.42]) },
        { rotateY: `${interpolate(clamped, [-1.5, 0, 1.5], [-48, 0, 48])}deg` },
        { scale: interpolate(Math.abs(clamped), [0, 1.5], [1, 0.8]) },
      ],
      opacity: interpolate(Math.abs(clamped), [0, 1, 1.5], [1, 0.92, 0.6]),
    };
  });
  return <Animated.View style={[styles.pageShadow, { height: width * PAGE_RATIO }, style]}>{children}</Animated.View>;
}

function Round({ icon, label, onPress, primary = false }: { icon: IconName; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.round, primary && styles.roundPrimary, pressed && styles.pressed]}
    >
      <Icon name={icon} size={20} color={primary ? 'textOnAccent' : 'text'} strokeWidth={1.75} />
    </Pressable>
  );
}

function AddTile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.addTile, pressed && styles.pressed]}>
      <View style={styles.addIcon}>
        <Icon name={icon} size={20} />
      </View>
      <Text variant="label">{label}</Text>
    </Pressable>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.screen,
  },
  headerText: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  carousel: {
    flexGrow: 1,
  },
  pageShadow: {
    shadowColor: colors.shadow,
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
  },
  hint: {
    paddingHorizontal: spacing.screen,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
    paddingTop: spacing.sm,
  },
  round: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  roundPrimary: {
    backgroundColor: colors.accent,
  },
  pressed: {
    opacity: 0.75,
  },
  addGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  addTile: {
    width: '31%',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  addIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  stickerTile: {
    width: '23%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));

