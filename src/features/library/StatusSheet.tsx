import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon, type IconName, Sheet, Text } from '@/components/ui';
import { type Book, statusLabel } from '@/data/books';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

import { FinishDateChoice } from './DayPicker';
import { type Entry, setStatus } from './libraryStore';
import { PagesThatDayForm } from './PagesThatDay';

const options: { status: Entry['status']; icon: IconName; detail: string }[] = [
  { status: 'reading', icon: 'book', detail: 'Ayraç rafta sırtından görünür' },
  { status: 'tbr', icon: 'bookmark', detail: 'Sırada bekleyenler. Uzun beklerse toz tutar' },
  { status: 'read', icon: 'check', detail: 'Bitirdin. Puan verip notlarını saklayabilirsin' },
  { status: 'dnf', icon: 'close', detail: 'Bıraktığın sayfa saklanır, istersen dönersin' },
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
// already marked read by then, so skipping or closing loses nothing.
export function StatusSheet({ book, onClose, onPicked }: StatusSheetProps) {
  const current = book && book.status !== 'none' ? book.status : null;
  const [askingDate, setAskingDate] = useState(false);
  // The finish day and the pages that were left, while asking for that day's pages.
  const [askingPages, setAskingPages] = useState<{ date: string; remaining: number } | null>(null);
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

  // A book on the shelf, finished on a day the reader remembers, may have
  // been read that day too.
  const finish = (date: string | null) => {
    if (!book) return;
    const remaining = Math.max(0, book.pages - (book.page ?? 0));
    setStatus(book.id, 'read', { finishedAt: date });
    onPicked?.('read');
    if (date && current) {
      setAskingDate(false);
      setAskingPages({ date, remaining });
    } else {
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
      onClose={onClose}
      title={
        askingPages ? 'O gün kaç sayfa okudun?' : askingDate ? 'Ne zaman bitirdin?' : current ? 'Durumu değiştir' : 'Rafına nasıl eklensin?'
      }
      subtitle={book?.title}
    >
      {askingPages && book ? (
        <PagesThatDayForm book={book} date={askingPages.date} remaining={askingPages.remaining || undefined} onDone={onClose} />
      ) : askingDate ? (
        <FinishDateChoice onPick={finish} />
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
                    {option.detail}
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
