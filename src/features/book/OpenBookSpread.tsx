import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';

import { UpperText } from '@/components/ui';
import type { Book } from '@/data/books';
import { type Note, PostItNote } from '@/features/feed/PostItNote';
import { buildJournal, PAGE_RATIO } from '@/features/journal/journalModel';
import { JournalPage } from '@/features/journal/JournalPage';
import { useLibrary } from '@/features/library/libraryStore';
import { BookplateLabel } from '@/features/bookplate/BookplateLabel';
import { type Bookplate, useBookplateOf } from '@/features/bookplate/bookplate';
import { useProfile } from '@/features/profile/profileStore';
import { fonts, sizes, spacing } from '@/theme';
import { t } from '@/i18n';

// Where the open book sits on the book page, measured from the top of the
// safe area: the page's top padding and the row with the back button above it.
export const SPREAD_TOP = spacing.lg + sizes.chip + spacing.lg;

// The open book's size and place on a screen this wide. The opening
// animation lands exactly here, so nothing jumps when the page appears.
export function spreadGeometry(screenWidth: number, safeTop: number) {
  const column = Math.min(screenWidth, 640);
  const pageWidth = Math.floor((column - spacing.screen * 2) / 2);
  const pageHeight = Math.round(pageWidth * PAGE_RATIO);
  return {
    pageWidth,
    pageHeight,
    left: Math.round((screenWidth - pageWidth * 2) / 2),
    top: safeTop + SPREAD_TOP,
  };
}

export const ENDPAPER = '#EEEBE1';

type TitlePageProps = {
  book: Book;
  width: number;
  ownerName?: string;
  ownerId?: string;
  ownerHandle?: string;
  // A design being tried in the ex libris editor, in place of the saved one.
  preview?: Bookplate;
};

// The left page: the inside of the front cover, with the book's particulars
// written on it like a bookplate.
// `ownerName` and `ownerId` are set when the book is on someone else's shelf:
// the label is then theirs, in their design.
export function TitlePage({ book, width, ownerName, ownerId, ownerHandle, preview }: TitlePageProps) {
  const profile = useProfile();
  const theirs = useBookplateOf(ownerId);
  const plate = preview ?? (ownerName ? theirs : profile.bookplate);
  const handle = ownerName ? ownerHandle : profile.handle;
  const text = plate.name === 'handle' && handle ? `@${handle}` : (ownerName ?? profile.name);
  const u = width / 170;
  // Small enough that the longest word of the title fits on one line, never split.
  const longest = Math.max(...book.title.split(' ').map((word) => word.length));
  const titleSize = Math.min(17 * u, (width - 34 * u) / (longest * 0.62));
  return (
    <View style={[styles.title, { width, height: width * PAGE_RATIO, borderLeftColor: book.spine, padding: 14 * u }]}>
      <View style={styles.titleTop}>
        <UpperText style={[styles.eyebrow, { fontSize: 7.5 * u }]}>{t().book.thisBook}</UpperText>
        <Text style={[styles.bookTitle, { fontSize: titleSize, lineHeight: titleSize * 1.24 }]} numberOfLines={4}>
          {book.title}
        </Text>
        <Text style={[styles.author, { fontSize: 10 * u }]} numberOfLines={2}>
          {book.author}
        </Text>
      </View>
      <View style={[styles.rule, { marginVertical: 10 * u }]} />
      {/* A bookplate: whose book this is, in the way its owner designed it. */}
      <BookplateLabel plate={plate} text={text} u={u} accent={book.spine} />
      <Text style={[styles.brand, { fontSize: 14 * u }]}>bookish</Text>
    </View>
  );
}

// Post-its stuck on pages further in, peeking out over the top of the
// book: up to three side by side, each at its own slant. One sits a little
// right of the middle of the right page; more spread left from there, over
// both pages, staying clear of the buttons in the corners above.
export const PEEK_MAX = 3;
export const PEEK_TILTS = [-5, 4, -2];
// How much higher or lower each one sits, so they are not in a line.
export const PEEK_LIFTS = [0, -3, 2];
const SIZE = 0.42;
const STEP = 0.38;
const SINGLE = 1.3;
const RIGHTMOST = 1.72;

export const peekingSize = (pageWidth: number) => Math.round(pageWidth * SIZE);
// How much of each shows above the pages.
export const peekOf = (pageWidth: number) => Math.round(peekingSize(pageWidth) * 0.36);

// Where each of `count` post-its stands, from the left edge of the open book.
export function peekSlots(count: number, pageWidth: number): number[] {
  const shown = Math.min(count, PEEK_MAX);
  const span = SIZE + STEP * (shown - 1);
  const start = Math.min(SINGLE, RIGHTMOST - span);
  return Array.from({ length: shown }, (_, index) => Math.round(pageWidth * (start + STEP * index)));
}

// The same post-its over the top of the shut cover, which starts at the
// right page's left edge and is `coverWidth` wide: closer together, to fit.
// On the last one shown, how many more there are.
export const moreCorner = (count: number, index: number) => (index === PEEK_MAX - 1 && count > PEEK_MAX ? `+${count - PEEK_MAX}` : undefined);

export function shutSlot(index: number, count: number, pageWidth: number, coverWidth: number): number {
  'worklet';
  const shown = Math.min(count, PEEK_MAX);
  const size = pageWidth * SIZE;
  if (shown < 2) return pageWidth + coverWidth * (SINGLE - 1);
  const step = Math.min(pageWidth * STEP, (coverWidth * 0.9 - size) / (shown - 1));
  return pageWidth + coverWidth * 0.05 + step * index;
}

// The right page: the first page of the book's journal with something of
// the reader's on it, so an emptied first page does not call the whole
// journal empty. Friends' post-its are left off it: on the open book they
// already peek out over the top of the pages, and showing them on the page
// too put each one there twice. The journal itself still has them, stuck
// in among the reader's notes.
export function FirstJournalPage({ book, width }: { book: Book; width: number }) {
  const library = useLibrary();
  const entry = library.entries[book.id];
  const journal = buildJournal(book, entry);
  const pages = journal.pages.map((items) => items.filter((item) => item.kind !== 'postit'));
  return (
    <JournalPage
      book={book}
      items={pages.find((items) => items.length > 0) ?? pages[0]}
      paper={journal.paper}
      width={width}
      empty={entry ? t().book.journalEmptyPage : t().book.journalNotYours}
    />
  );
}

type OpenBookSpreadProps = {
  book: Book;
  pageWidth: number;
  onOpenJournal?: () => void;
  // Putting the book away: a swipe to the right, and a tap on the left page
  // unless `onShut` takes the tap.
  onClose?: () => void;
  // Shutting the book where it lies, to look at its cover.
  onShut?: () => void;
  ownerName?: string;
  ownerId?: string;
  ownerHandle?: string;
  // Post-its peeking out over the top of the pages, newest first, and what
  // a tap on one does.
  notes?: Note[];
  onNotePress?: (index: number) => void;
};

// Both pages side by side, as the book lies open.
export function OpenBookSpread({ book, pageWidth, onOpenJournal, onClose, onShut, ownerName, ownerId, ownerHandle, notes = [], onNotePress }: OpenBookSpreadProps) {
  const swipe = Gesture.Pan()
    .activeOffsetX(24)
    .failOffsetY([-16, 16])
    .onEnd((event) => {
      if (onClose && event.translationX > 60) scheduleOnRN(onClose);
    });
  // The spread reaches up over the peeking post-its, so a tap on one lands,
  // without moving the pages from where the opening animation puts them.
  const reach = notes.length ? peekOf(pageWidth) + 4 : 0;
  const slots = peekSlots(notes.length, pageWidth);
  const size = peekingSize(pageWidth);
  return (
    <GestureDetector gesture={swipe}>
    <View style={[styles.spread, { marginTop: -reach, paddingTop: reach }]}>
      {/* Behind the pages: only what sticks out over them shows. The newest
          is on the left and on top. */}
      {slots
        .map((left, index) => (
          <Pressable
            key={notes[index].id}
            accessibilityRole="button"
            accessibilityLabel={`${notes[index].text} ${notes[index].sign}`}
            disabled={!onNotePress}
            onPress={() => onNotePress?.(index)}
            style={[styles.sticker, { left, top: reach - peekOf(pageWidth) + PEEK_LIFTS[index] }]}
          >
            <PostItNote note={notes[index]} size={size} tilt={PEEK_TILTS[index]} corner={moreCorner(notes.length, index)} />
          </Pressable>
        ))
        .reverse()}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={onShut ? t().book.closeShowCover : t().book.closeBook}
        disabled={!onShut && !onClose}
        onPress={onShut ?? onClose}
      >
        <TitlePage book={book} width={pageWidth} ownerName={ownerName} ownerId={ownerId} ownerHandle={ownerHandle} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t().book.openJournal}
        disabled={!onOpenJournal}
        onPress={onOpenJournal}
      >
        <FirstJournalPage book={book} width={pageWidth} />
      </Pressable>
      {/* The fold down the middle. */}
      <View style={[styles.fold, { top: reach, left: pageWidth - 6 }]} pointerEvents="none" />
    </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  spread: {
    flexDirection: 'row',
    alignSelf: 'center',
    shadowColor: '#1F2422',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
  },
  title: {
    backgroundColor: ENDPAPER,
    borderLeftWidth: 6,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    justifyContent: 'space-between',
  },
  titleTop: {
    gap: 4,
  },
  eyebrow: {
    fontFamily: fonts.sansStrong,
    letterSpacing: 1.2,
    color: '#8A908B',
  },
  bookTitle: {
    fontFamily: fonts.serifBold,
    color: '#1F2422',
  },
  author: {
    fontFamily: fonts.sansMedium,
    color: '#5C625E',
  },
  rule: {
    height: 1,
    backgroundColor: 'rgba(31,36,34,0.15)',
  },
  brand: {
    fontFamily: fonts.hand,
    color: '#A7ADA8',
    marginTop: 'auto',
    paddingTop: 8,
  },
  sticker: {
    position: 'absolute',
  },
  fold: {
    position: 'absolute',
    bottom: 0,
    width: 12,
    backgroundColor: 'rgba(0,0,0,0.07)',
  },
});
