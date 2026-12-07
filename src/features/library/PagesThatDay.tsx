import { useState } from 'react';
import { View } from 'react-native';

import { Button, Chip, Sheet, Text, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { successFeedback } from '@/lib/haptics';
import { spacing, themed } from '@/theme';

import { dayLabel } from './DayPicker';
import { logSession } from './libraryStore';
import { t } from '@/i18n';

// How many pages the reader read on a day a book was finished, asked only
// when they want to say. Nothing is ever filled in for them: what they type
// becomes that day's reading, so the candle, the calendar and the painting
// count it; left empty, the day keeps only the finish.
export function PagesThatDayForm({
  book,
  date,
  remaining,
  logged,
  onDone,
}: {
  book: Book;
  date: string;
  // Pages between the bookmark and the end, when known: offered, not assumed.
  remaining?: number;
  // Pages already written for that day, so only what came after is added.
  logged?: number;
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
        {t().dates.pagesThatDayBody(dayLabel(date))}
      </Text>
      {logged ? <Text color="textSecondary">{t().dates.pagesAlreadyLogged(logged)}</Text> : null}
      <TextField
        label={t().progress.page}
        value={text}
        onChangeText={(value) => setText(value.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder={remaining ? String(remaining) : `1–${book.pages}`}
        hint={text !== '' && !valid ? t().dates.pagesRange(book.pages) : undefined}
        error={text !== '' && !valid}
        maxLength={5}
      />
      {remaining ? (
        <View style={styles.chips}>
          <Chip label={t().dates.readTheRest(remaining)} selected={text === String(remaining)} onPress={() => setText(String(remaining))} />
        </View>
      ) : null}
      <Button label={t().common.save} disabled={!valid} onPress={save} />
      <Button variant="quiet" label={t().common.skip} onPress={onDone} />
    </View>
  );
}

// The same question on its own, for a finished day already on the calendar.
export function PagesThatDaySheet({ book, date, onClose }: { book: Book | null; date: string; onClose: () => void }) {
  return (
    <Sheet visible={!!book} onClose={onClose} title={t().dates.pagesThatDayTitle} subtitle={book?.title}>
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
