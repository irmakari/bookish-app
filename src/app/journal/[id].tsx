import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { ScrollView } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, confirm, EmptyState, Icon, IconButton, type IconName, Sheet, showToast, Text, TopBar, useAfterSheet } from '@/components/ui';
import { bookById } from '@/data/books';
import { moodsForBook } from '@/data/readingLog';
import { type JournalItem, buildJournal, PAGE_RATIO, paperLabel, placementFor } from '@/features/journal/journalModel';
import { JournalPage } from '@/features/journal/JournalPage';
import { QuoteViewer } from '@/features/journal/QuoteViewer';
import { isLabelSticker, Sticker, stickerKinds, stickerLabel } from '@/features/journal/Sticker';
import { MoodSummary } from '@/features/book/MoodTags';
import { NoteSheet, QuoteSheet } from '@/features/library/editors';
import {
  addPhoto,
  addSticker,
  type Paper,
  type Placement,
  removeJournalItem,
  setPaper,
  setPlacement,
  useLibrary,
} from '@/features/library/libraryStore';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';
import { goBack } from '@/lib/navigation';
import { t } from '@/i18n';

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
  // A quote with a page photo, lifted off the page to be turned over.
  const [viewing, setViewing] = useState<string | null>(null);
  // What a tile or a button chose waits until its sheet has gone: iOS
  // shows one sheet, picker or modal screen at a time.
  const { after, run } = useAfterSheet();
  const thenAdding = (action: () => void) => {
    after(action);
    setAdding(false);
  };

  const journal = useMemo(() => {
    const own = bookById(id);
    return own ? buildJournal(own, library.entries[id]) : { paper: 'cream' as Paper, pages: [[]] as JournalItem[][] };
  }, [id, library]);
  const pageCount = journal.pages.length;
  // Nothing on any page: only then is the journal itself empty.
  const blank = journal.pages.every((items) => items.length === 0);

  const goTo = useCallback(
    (page: number) => {
      setTimeout(() => scroll.current?.scrollTo({ x: page * interval, animated: true }), 60);
      setCurrent(page);
    },
    [interval],
  );

  // When the last thing on the last page goes, that page goes too, and the
  // view is on the page before it.
  if (current > pageCount - 1) setCurrent(pageCount - 1);

  // A new thing goes on the page in view; when that page is full, on a fresh one.
  const placeNew = useCallback(
    (itemId: string) => {
      const placement = placementFor(journal, current);
      setPlacement(id, itemId, placement);
      if (placement.page !== current) goTo(placement.page);
    },
    [id, journal, current, goTo],
  );

  // Moves a thing to another page of the journal and follows it there.
  const moveTo = useCallback(
    (item: JournalItem, page: number) => {
      setPlacement(id, item.id, { ...item.placement, page });
      setSelected(null);
      setEditNote(null);
      setEditQuote(null);
      goTo(page);
    },
    [id, goTo],
  );

  // From the polaroid turned over to the quote's editor.
  const editViewed = useCallback((quoteId: string) => {
    setViewing(null);
    setEditQuote(quoteId);
  }, [setViewing, setEditQuote]);

  // Stable, so the pages' gestures are not rebuilt while one is in use.
  // Dropped onto the page beside, the journal follows it there.
  const onMove = useCallback(
    (item: JournalItem, placement: Placement) => {
      setPlacement(id, item.id, placement);
      if (placement.page !== item.placement.page) goTo(placement.page);
    },
    [id, goTo],
  );
  // A tap opens what the thing is for: a note or a quote straight in its
  // editor. Size, turn and place are the fingers' job on the page itself.
  const onTap = useCallback((item: JournalItem) => {
    tapFeedback();
    if (item.kind === 'note') setEditNote(item.id);
    else if (item.kind === 'quote') {
      if (item.photoUri) setViewing(item.id);
      else setEditQuote(item.id);
    }
    else setSelected(item);
  }, [setViewing, setEditQuote]);

  if (!book || !entry) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + spacing.lg, paddingHorizontal: spacing.screen }]}>
        <EmptyState
          title={t().journal.noneTitle}
          body={t().journal.noneBody}
          action={{ label: t().session.goBack, onPress: () => goBack() }}
        />
      </View>
    );
  }

  // How the reader's sittings with this book felt, when they said.
  const moods = moodsForBook(book.id);

  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/book/[id]', params: { id } }));

  const addPicture = async (camera: boolean) => {
    if (camera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        showToast(t().journal.cameraDenied);
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true, aspect: [1, 1] };
    const result = camera
      ? await ImagePicker.launchCameraAsync(options).catch(() => null)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (!result) {
      showToast(t().journal.noCamera);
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

  // The page goes to the share editor, as a piece of the journal on a story card.
  const sharePage = () => {
    router.push({ pathname: '/share/card', params: { bookId: book.id, template: 'journal', page: String(current) } });
  };

  const itemById = (itemId: string | null) => (itemId ? journal.pages.flat().find((item) => item.id === itemId) : undefined);

  const pageMove = (item: JournalItem | undefined) =>
    item ? <PageMove page={item.placement.page} onMove={(page) => moveTo(item, page)} /> : null;
  const editingQuote = itemById(editQuote);
  const viewed = itemById(viewing);

  const remove = async () => {
    if (!selected) return;
    const item = selected;
    const label = itemTitle(item);
    if (item.kind !== 'sticker' && !(await confirm(t().journal.deleteTitle(label), t().journal.deleteBody, t().common.delete))) return;
    setSelected(null);
    removeJournalItem(book.id, item.id);
    showToast(t().journal.deleted(label));
  };

  return (
    <View style={styles.root}>
      <TopBar
        style={[styles.header, { paddingTop: insets.top + spacing.sm }]}
        left={<IconButton plain icon="close" label={t().common.close} onPress={close} />}
        title={book.title}
        subtitle={t().journal.pageOf(current + 1, pageCount, paperLabel[journal.paper])}
      />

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
            <View>
              <JournalPage
                book={book}
                items={items}
                paper={journal.paper}
                width={pageWidth}
                pageNumber={index + 1}
                onTapItem={onTap}
                onMoveItem={onMove}
                scrollRef={scroll}
                empty={index === 0 && blank ? t().journal.emptyFirst : t().journal.emptyPage}
              />
            </View>
          </TiltedPage>
        ))}
      </ScrollView>

      {moods.length ? (
        <View style={styles.hint}>
          <MoodSummary moods={moods} centered />
        </View>
      ) : null}
      <Text variant="caption" color="textMuted" align="center" style={styles.hint}>
        {t().journal.hint}
      </Text>

      <View style={[styles.toolbar, { paddingBottom: insets.bottom + spacing.md }]}>
        <Round icon="more" label={t().journal.paper} onPress={() => setPaperOpen(true)} />
        <Round icon="share" label={t().journal.sharePage} onPress={sharePage} />
        <Round icon="plus" label={t().journal.add} onPress={() => setAdding(true)} primary />
      </View>

      <Sheet visible={adding} onClose={() => setAdding(false)} onHidden={run} title={t().journal.addTitle} subtitle={t().journal.page(current + 1)}>
        <View style={styles.addGrid}>
          <AddTile icon="edit" label={t().journal.kinds.note} onPress={() => thenAdding(() => setNoteOpen(true))} />
          <AddTile icon="quote" label={t().journal.kinds.quote} onPress={() => thenAdding(() => setQuoteOpen(true))} />
          <AddTile icon="photo" label={t().journal.kinds.photo} onPress={() => thenAdding(() => addPicture(false))} />
          <AddTile icon="camera" label={t().journal.camera} onPress={() => thenAdding(() => addPicture(true))} />
          <AddTile icon="sparkle" label={t().journal.kinds.sticker} onPress={() => thenAdding(() => setStickers(true))} />
        </View>
      </Sheet>

      <Sheet visible={stickers} onClose={() => setStickers(false)} title={t().journal.pickSticker}>
        <View style={styles.stickerGrid}>
          {stickerKinds.map((kind) => (
            <Pressable
              key={kind}
              accessibilityRole="button"
              accessibilityLabel={stickerLabel[kind]}
              onPress={() => stick(kind)}
              style={({ pressed }) => [styles.stickerTile, pressed && styles.pressed]}
            >
              <Sticker kind={kind} size={isLabelSticker(kind) ? 44 : 52} />
            </Pressable>
          ))}
        </View>
      </Sheet>

      <Sheet visible={paperOpen} onClose={() => setPaperOpen(false)} title={t().journal.paper} subtitle={t().journal.paperSubtitle}>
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

      {/* Photos and stickers have nothing to write in: only where they sit, and taking them out.
          A friend's post-it is theirs: it can be moved, not taken out. */}
      <Sheet
        visible={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? itemTitle(selected) : ''}
        subtitle={selected?.kind === 'postit' ? t().journal.postitFrom(selected.from) : undefined}
      >
        {selected ? (
          <>
            {pageMove(selected)}
            {selected.kind === 'postit' ? null : <Button variant="quiet" label={t().journal.removeFromJournal} onPress={remove} />}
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
        footer={pageMove(itemById(editNote))}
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
        onHidden={run}
        footer={
          editingQuote ? (
            <View style={styles.quoteExtras}>
              {pageMove(editingQuote)}
              <Button
                variant="secondary"
                label={t().journal.quoteCard}
                onPress={() => {
                  const quoteId = editingQuote.id;
                  after(() => router.push({ pathname: '/share/card', params: { bookId: book.id, template: 'quote', quoteId } }));
                  setEditQuote(null);
                }}
              />
              <Button
                variant="secondary"
                label={t().journal.shareInFeed}
                onPress={() => {
                  const quoteId = editingQuote.id;
                  after(() => router.push({ pathname: '/compose', params: { kind: 'quote', bookId: book.id, quoteId } }));
                  setEditQuote(null);
                }}
              />
            </View>
          ) : null
        }
      />

      {viewed?.kind === 'quote' && viewed.photoUri ? (
        <QuoteViewer
          item={viewed}
          book={book}
          onClose={() => setViewing(null)}
          onEdit={() => editViewed(viewed.id)}
        />
      ) : null}
    </View>
  );
}

// Which page of the journal a thing is on, and a step either way.
function PageMove({ page, onMove }: { page: number; onMove: (page: number) => void }) {
  return (
    <View style={styles.pageMove}>
      <Text variant="label" color="textSecondary">
        {t().journal.onPage(page + 1)}
      </Text>
      <View style={styles.chips}>
        {page > 0 ? <Chip label={t().journal.previousPage} selected={false} onPress={() => onMove(page - 1)} /> : null}
        <Chip label={t().journal.nextPage} selected={false} onPress={() => onMove(page + 1)} />
      </View>
    </View>
  );
}

function itemTitle(item: JournalItem): string {
  return t().journal.kinds[item.kind];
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
    paddingHorizontal: spacing.screen,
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
    width: 28,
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
  pageMove: {
    gap: spacing.sm,
  },
  quoteExtras: {
    gap: spacing.md,
  },
}));

