import { useState } from 'react';
import { View } from 'react-native';

import { Chip, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { spacing, themed, typography } from '@/theme';

import { pageAt, percentAt, setPercentMode, usePercentMode } from './percentMode';
import { t } from '@/i18n';

export function parsePage(text: string, max: number): { page: number | null; problem: string | null } {
  if (!text.trim()) return { page: null, problem: null };
  const page = Number(text);
  if (!Number.isInteger(page) || page < 0) return { page: null, problem: t().progress.pageMissing };
  if (page > max) return { page: null, problem: t().progress.tooManyPages(max) };
  return { page, problem: null };
}

// A percentage, turned into the page of the printed book it stands for.
function parsePercent(text: string, pages: number): { page: number | null; problem: string | null } {
  if (!text.trim()) return { page: null, problem: null };
  const percent = Number(text);
  if (!Number.isInteger(percent) || percent < 0) return { page: null, problem: t().progress.percentMissing };
  if (percent > 100) return { page: null, problem: t().progress.tooMuchPercent };
  return { page: pageAt(percent, pages), problem: null };
}

export type ProgressEntry = ReturnType<typeof useProgressEntry>;

// Where the reader has got to, typed as a page or, for a book followed by
// percentage, as a percentage. Either way it comes out as a page.
export function useProgressEntry(book: Book, startPage: number) {
  const percent = usePercentMode(book.id, book.pages);
  const [text, setText] = useState(() => String(percent ? percentAt(startPage, book.pages) : startPage));
  const typed = percent ? parsePercent(text, book.pages) : parsePage(text, book.pages);
  // A percentage left as it was keeps the page the bookmark is on: turning
  // page 60 into 19% and back gives 59, and saving untouched would move the
  // bookmark back a page.
  const parsed = percent && text === String(percentAt(startPage, book.pages)) ? { page: startPage, problem: null } : typed;

  // Switching keeps the same place, written the other way.
  const switchTo = (next: boolean) => {
    if (next === percent) return;
    const page = parsed.page ?? startPage;
    setPercentMode(book.id, next);
    setText(String(next ? percentAt(page, book.pages) : page));
  };

  // A step along, in what is being typed: pages, or points of a percent.
  const current = Number(text) || 0;
  const step = (by: number) => setText(String(Math.max(0, Math.min(percent ? 100 : book.pages, current + by))));
  const toEnd = () => setText(String(percent ? 100 : book.pages));

  return { percent, text, setText, page: parsed.page, problem: parsed.problem, switchTo, step, toEnd };
}

// The field itself, with the choice of page or percentage over it. A book
// without a page count is typed in pages only.
export function ProgressField({ book, entry, hint }: { book: Book; entry: ProgressEntry; hint: string }) {
  return (
    <View style={styles.root}>
      {book.pages > 0 ? (
        <View style={styles.modes} accessibilityRole="radiogroup">
          <Chip label={t().progress.page} selected={!entry.percent} onPress={() => entry.switchTo(false)} />
          <Chip label={t().progress.percent} selected={entry.percent} onPress={() => entry.switchTo(true)} />
        </View>
      ) : null}
      <TextField
        value={entry.text}
        onChangeText={(text) => entry.setText(text.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        style={styles.bigInput}
        hint={entry.problem ?? hint}
        error={!!entry.problem}
        maxLength={entry.percent ? 3 : 5}
        selectTextOnFocus
        accessibilityLabel={entry.percent ? t().progress.whichPercent : t().progress.whichPage}
      />
    </View>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.md,
  },
  modes: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  bigInput: {
    ...typography.display,
    height: 72,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
}));
