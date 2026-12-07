import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, Icon, type IconName, Sheet, showToast, Text } from '@/components/ui';
import { type Book, statusLabel } from '@/data/books';
import { guessPuzzleKind } from '@/features/hobby/hobby';
import { puzzleDetails, puzzleForm, PuzzleFields, type PuzzleForm } from '@/features/hobby/PuzzleFields';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

import { FinishDateChoice } from './DayPicker';
import { type Entry, lastReadingDay, libraryState, setHobby, setStatus, unsetHobby } from './libraryStore';
import { PagesThatDayForm } from './PagesThatDay';
import { t } from '@/i18n';

const options: { status: Exclude<Entry['status'], 'none'>; icon: IconName }[] = [
  { status: 'reading', icon: 'book' },
  { status: 'tbr', icon: 'bookmark' },
  { status: 'read', icon: 'check' },
  { status: 'dnf', icon: 'close' },
];

type StatusSheetProps = {
  book: Book | null;
  onClose: () => void;
  // Called after the status is set, with the one picked.
  onPicked?: (status: Entry['status']) => void;
  // Called after the book is put on the hobby shelf or its puzzle details
  // are saved; the sheet says so itself.
  onHobby?: () => void;
};

// Where a book goes on the shelf: reading, to read, read or set aside.
// Moving a book to read asks next when it was finished, and then, if the
// reader wants to say, how many pages they read that day. The book is
// already marked read by then, so skipping or closing loses nothing; the
// word that it moved waits until the question has gone, so it never covers it.
//
// A puzzle book (features/hobby) is shown its puzzle details instead, with
// a way back to the reading shelf. A book being added whose title reads
// like a puzzle book starts there too, with a way out.
export function StatusSheet({ book, onClose, onPicked, onHobby }: StatusSheetProps) {
  const current = book && book.status !== 'none' ? book.status : null;
  const [askingDate, setAskingDate] = useState(false);
  // The finish day, the pages that were left and those already written for
  // that day, while asking for that day's pages.
  const [askingPages, setAskingPages] = useState<{ date: string; remaining: number; logged: number } | null>(null);
  const [puzzle, setPuzzle] = useState<PuzzleForm | null>(null);
  const [triedPuzzle, setTriedPuzzle] = useState(false);
  const open = !!book;
  // Each time it opens it starts at the statuses.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setAskingDate(false);
      setAskingPages(null);
      setTriedPuzzle(false);
      const entry = book ? libraryState().entries[book.id] : undefined;
      setPuzzle(
        book && (book.hobby || (!current && guessPuzzleKind(book.title))) ? puzzleForm(book.title, book.hobby ? entry : undefined) : null,
      );
    }
  }

  // Closing while that day's pages are asked for is when the move is told.
  const close = () => {
    if (askingPages) onPicked?.('read');
    onClose();
  };

  // A book on the shelf, finished on a day the reader remembers, may have
  // been read that day too. When that day already has pages for it and the
  // bookmark is at the end, every page is counted: asked again, the same
  // pages would be counted twice. With pages still left, the question says
  // what is already written, so only the rest is added.
  const finish = (date: string | null) => {
    if (!book) return;
    const remaining = Math.max(0, book.pages - (book.page ?? 0));
    setStatus(book.id, 'read', { finishedAt: date });
    const sameDay = libraryState().sessions.filter((s) => s.bookId === book.id && s.date === date);
    const logged = sameDay.reduce((sum, s) => sum + s.pages, 0);
    if (date && current && !(logged > 0 && remaining === 0)) {
      setAskingDate(false);
      setAskingPages({ date, remaining, logged });
    } else {
      onPicked?.('read');
      onClose();
    }
  };

  const savePuzzle = () => {
    if (!book || !puzzle) return;
    const details = puzzleDetails(puzzle);
    if (!details) {
      setTriedPuzzle(true);
      return;
    }
    setHobby(book.id, details);
    showToast(book.hobby ? t().hobby.saved : t().hobby.added);
    onHobby?.();
    onClose();
  };

  const backToReading = () => {
    if (!book) return;
    unsetHobby(book.id);
    showToast(t().hobby.movedBack);
    onClose();
  };

  const pick = (status: Entry['status'], finishedAt?: string | null) => {
    if (!book) return;
    setStatus(book.id, status, finishedAt === undefined ? {} : { finishedAt });
    onPicked?.(status);
    onClose();
  };

  return (
    <Sheet
      visible={open}
      onClose={close}
      title={
        puzzle
          ? t().hobby.title
          : askingPages
          ? t().statusSheet.pagesThatDay
          : askingDate
            ? t().statusSheet.whenFinished
            : current
              ? t().statusSheet.change
              : t().statusSheet.add
      }
      subtitle={book?.title}
    >
      {puzzle && book ? (
        <View style={styles.puzzle}>
          <PuzzleFields form={puzzle} onChange={setPuzzle} tried={triedPuzzle} />
          <Button label={book.hobby ? t().hobby.save : t().hobby.add} onPress={savePuzzle} />
          {book.hobby ? (
            <Button variant="secondary" label={t().hobby.backToReading} onPress={backToReading} />
          ) : (
            <Button variant="secondary" label={t().hobby.notPuzzle} onPress={() => setPuzzle(null)} />
          )}
        </View>
      ) : askingPages && book ? (
        <PagesThatDayForm
          book={book}
          date={askingPages.date}
          remaining={askingPages.remaining || undefined}
          logged={askingPages.logged || undefined}
          onDone={close}
        />
      ) : askingDate ? (
        <FinishDateChoice onPick={finish} min={book && current ? lastReadingDay(book.id) : undefined} />
      ) : (
        <View style={styles.list}>
          {options.map((option) => {
            const selected = current === option.status;
            return (
              <Pressable
                key={option.status}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => {
                  if (!book) return;
                  tapFeedback();
                  if (option.status === 'read' && !selected) setAskingDate(true);
                  else pick(option.status);
                }}
                style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed]}
              >
                <View style={styles.icon}>
                  <Icon name={option.icon} size={20} color={selected ? 'accent' : 'text'} />
                </View>
                <View style={styles.text}>
                  <Text variant="bodyStrong">{statusLabel[option.status]}</Text>
                  <Text variant="small" color="textSecondary">
                    {t().statusSheet[option.status]}
                  </Text>
                </View>
                {selected ? <Icon name="check" size={18} color="accent" strokeWidth={2} /> : null}
              </Pressable>
            );
          })}
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (!book) return;
              tapFeedback();
              setPuzzle(puzzleForm(book.title));
            }}
            style={({ pressed }) => [styles.row, styles.divided, pressed && styles.pressed]}
          >
            <View style={styles.icon}>
              <Icon name="puzzle" size={20} color="text" />
            </View>
            <View style={styles.text}>
              <Text variant="bodyStrong">{t().hobby.moveToHobby}</Text>
              <Text variant="small" color="textSecondary">
                {t().hobby.moveToHobbyHint}
              </Text>
            </View>
          </Pressable>
        </View>
      )}
    </Sheet>
  );
}

const styles = themed(() => ({
  list: {
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  selected: {
    backgroundColor: colors.surfacePressed,
  },
  pressed: {
    backgroundColor: colors.surfacePressed,
  },
  icon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
  divided: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  puzzle: {
    gap: spacing.lg,
  },
}));
