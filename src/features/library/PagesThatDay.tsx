import { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, Sheet, Text, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { successFeedback } from '@/lib/haptics';
import { spacing, themed } from '@/theme';

import { dayLabel } from './DayPicker';
import { logSession } from './libraryStore';

// How many pages the reader read on a day a book was finished, asked only
// when they want to say. Nothing is ever filled in for them: what they type
// becomes that day's reading, so the candle, the calendar and the painting
// count it; left empty, the day keeps only the finish.
export function PagesThatDayForm({
  book,
  date,
  remaining,
  onDone,
}: {
  book: Book;
  date: string;
  // Pages between the bookmark and the end, when known: offered, not assumed.
  remaining?: number;
  // Called once the reader has answered or skipped.
  onDone: () => void;
}) {
  const [text, setText] = useState('');
  const pages = Number(text);
  const valid = text !== '' && Number.isInteger(pages) && pages > 0 && pages <= book.pages;

  const save = () => {
    if (!valid) return;
    logSession({ date, bookId: book.id, pages, minutes: 0 });
    successFeedback();
    onDone();
  };

  return (
    <View style={styles.form}>
      <Text color="textSecondary">
        İstersen {dayLabel(date)} kaç sayfa okuduğunu yaz. O günün okuması sayılır; mumun ve tablon ona göre yanar. Boş
        bırakırsan yalnızca bitirdiğin gün kaydedilir.
      </Text>
      <TextField
        label="Sayfa"
        value={text}
        onChangeText={(value) => setText(value.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder={remaining ? String(remaining) : `1–${book.pages}`}
        hint={text !== '' && !valid ? `1 ile ${book.pages} arasında bir sayı yaz` : undefined}
        error={text !== '' && !valid}
        maxLength={5}
      />
      {remaining ? (
        <View style={styles.chips}>
          <Chip label={`Kalan ${remaining} sayfayı okudum`} selected={text === String(remaining)} onPress={() => setText(String(remaining))} />
        </View>
      ) : null}
      <Button label="Kaydet" disabled={!valid} onPress={save} />
      <Button variant="quiet" label="Atla" onPress={onDone} />
    </View>
  );
}

// The same question on its own, for a finished day already on the calendar.
export function PagesThatDaySheet({ book, date, onClose }: { book: Book | null; date: string; onClose: () => void }) {
  return (
    <Sheet visible={!!book} onClose={onClose} title="O gün kaç sayfa?" subtitle={book?.title}>
      {book ? <PagesThatDayForm book={book} date={date} onDone={onClose} /> : null}
    </Sheet>
  );
}

const styles = themed(() => ({
  form: {
    gap: spacing.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
