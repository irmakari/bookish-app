import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName, Sheet, Text } from '@/components/ui';
import { type Book, statusLabel } from '@/data/books';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

import { FinishDateChoice } from './DayPicker';
import { type Entry, lastReadingDay, libraryState, setStatus } from './libraryStore';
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
};

// Where a book goes on the shelf: reading, to read, read or set aside.
// Moving a book to read asks next when it was finished, and then, if the
// reader wants to say, how many pages they read that day. The book is
// already marked read by then, so skipping or closing loses nothing; the
// word that it moved waits until the question has gone, so it never covers it.
export function StatusSheet({ book, onClose, onPicked }: StatusSheetProps) {
  const current = book && book.status !== 'none' ? book.status : null;
  const [askingDate, setAskingDate] = useState(false);
  // The finish day, the pages that were left and those already written for
  // that day, while asking for that day's pages.
  const [askingPages, setAskingPages] = useState<{ date: string; remaining: number; logged: number } | null>(null);
  const open = !!book;
  // Each time it opens it starts at the statuses.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setAskingDate(false);
      setAskingPages(null);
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
        askingPages
          ? t().statusSheet.pagesThatDay
          : askingDate
            ? t().statusSheet.whenFinished
            : current
              ? t().statusSheet.change
              : t().statusSheet.add
      }
      subtitle={book?.title}
    >
      {askingPages && book ? (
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
}));
