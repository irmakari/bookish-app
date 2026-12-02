import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';

import { UpperText } from '@/components/ui';
import type { Book } from '@/data/books';
import { buildJournal, PAGE_RATIO } from '@/features/journal/journalModel';
import { JournalPage } from '@/features/journal/JournalPage';
import { useLibrary } from '@/features/library/libraryStore';
import { useProfile } from '@/features/profile/profileStore';
import { fonts, sizes, spacing } from '@/theme';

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

// The left page: the inside of the front cover, with the book's particulars
// written on it like a bookplate.
// `ownerName` is set when the book is on someone else's shelf.
export function TitlePage({ book, width, ownerName }: { book: Book; width: number; ownerName?: string }) {
  const profile = useProfile();
  const u = width / 170;
  // Small enough that the longest word of the title fits on one line, never split.
  const longest = Math.max(...book.title.split(' ').map((word) => word.length));
  const titleSize = Math.min(17 * u, (width - 34 * u) / (longest * 0.62));
  return (
    <View style={[styles.title, { width, height: width * PAGE_RATIO, borderLeftColor: book.spine, padding: 14 * u }]}>
      <View style={styles.titleTop}>
        <UpperText style={[styles.eyebrow, { fontSize: 7.5 * u }]}>Bu kitap</UpperText>
        <Text style={[styles.bookTitle, { fontSize: titleSize, lineHeight: titleSize * 1.24 }]} numberOfLines={4}>
          {book.title}
        </Text>
        <Text style={[styles.author, { fontSize: 10 * u }]} numberOfLines={2}>
          {book.author}
        </Text>
      </View>
      <View style={[styles.rule, { marginVertical: 10 * u }]} />
      {/* A bookplate: whose book this is, written by hand. */}
      <View style={{ gap: 2 * u }}>
        <Text style={[styles.eyebrow, { fontSize: 7 * u }]}>EX LIBRIS</Text>
        <Text style={[styles.hand, { fontSize: 19 * u }]}>{ownerName ?? profile.name}</Text>
      </View>
      <Text style={[styles.brand, { fontSize: 14 * u }]}>bookish</Text>
    </View>
  );
}

// The right page: the first page of the book's journal.
export function FirstJournalPage({ book, width }: { book: Book; width: number }) {
  const library = useLibrary();
  const entry = library.entries[book.id];
  const journal = buildJournal(book, entry);
  return (
    <JournalPage
      book={book}
      items={journal.pages[0]}
      paper={journal.paper}
      width={width}
      empty={entry ? 'Defterin boş.\nİlk notunu ekle' : 'Rafına ekleyince\nbu defter senin olur'}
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
};

// Both pages side by side, as the book lies open.
export function OpenBookSpread({ book, pageWidth, onOpenJournal, onClose, onShut, ownerName }: OpenBookSpreadProps) {
  const swipe = Gesture.Pan()
    .activeOffsetX(24)
    .failOffsetY([-16, 16])
    .onEnd((event) => {
      if (onClose && event.translationX > 60) scheduleOnRN(onClose);
    });
  return (
    <GestureDetector gesture={swipe}>
    <View style={styles.spread}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={onShut ? 'Kitabı kapat, kapağını gör' : 'Kitabı kapat'}
        disabled={!onShut && !onClose}
        onPress={onShut ?? onClose}
      >
        <TitlePage book={book} width={pageWidth} ownerName={ownerName} />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Defteri aç"
        disabled={!onOpenJournal}
        onPress={onOpenJournal}
      >
        <FirstJournalPage book={book} width={pageWidth} />
      </Pressable>
      {/* The fold down the middle. */}
      <View style={[styles.fold, { left: pageWidth - 6 }]} pointerEvents="none" />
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
  hand: {
    fontFamily: fonts.handStrong,
    color: '#3D4541',
  },
  brand: {
    fontFamily: fonts.hand,
    color: '#A7ADA8',
    marginTop: 'auto',
    paddingTop: 8,
  },
  fold: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 12,
    backgroundColor: 'rgba(0,0,0,0.07)',
  },
});
