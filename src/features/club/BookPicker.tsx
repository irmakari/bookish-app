import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Card, Chip, ListRow, Text, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { search } from '@/data/discover';
import { BookCover } from '@/features/book/BookCover';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { searchBooks } from '@/lib/bookSearch';
import { localIso } from '@/lib/dates';
import { colors, spacing, themed } from '@/theme';
import { type Strings, t } from '@/i18n';

const sameBook = (a: Book, b: Book) =>
  a.title.toLocaleLowerCase('tr-TR') === b.title.toLocaleLowerCase('tr-TR') &&
  a.author.split(',')[0].trim().toLocaleLowerCase('tr-TR') === b.author.split(',')[0].trim().toLocaleLowerCase('tr-TR');

// Picks the book a club reads: one from the reader's own shelf, or any book
// found by searching. `exclude` is the book the club is already on.
export function BookPicker({
  picked,
  onPick,
  exclude,
}: {
  picked: Book | null;
  onPick: (book: Book | null) => void;
  exclude?: string;
}) {
  useLibrary();
  const [query, setQuery] = useState('');
  const trimmed = query.trim();
  const [online, setOnline] = useState<{ query: string; books: Book[] } | null>(null);

  useEffect(() => {
    if (trimmed.length < 2) return;
    let current = true;
    const timer = setTimeout(() => {
      searchBooks(trimmed)
        .then((books) => current && setOnline({ query: trimmed, books }))
        .catch(() => current && setOnline({ query: trimmed, books: [] }));
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [trimmed]);

  if (picked) {
    return (
      <Card style={styles.picked}>
        <BookCover book={picked} width={48} />
        <View style={styles.rowText}>
          <Text variant="bookTitleSmall" numberOfLines={2}>
            {picked.title}
          </Text>
          <Text variant="small" color="textSecondary" numberOfLines={1}>
            {picked.author} · {t().common.pages(picked.pages)}
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => onPick(null)} hitSlop={spacing.sm}>
          <Text variant="label" color="accent">
            {t().club.change}
          </Text>
        </Pressable>
      </Card>
    );
  }

  const local = trimmed ? search(query) : [];
  const fresh = online?.query === trimmed ? online.books : [];
  const searching = trimmed.length >= 2 && online?.query !== trimmed;
  // Before typing, what is waiting on the reader's own shelf.
  const shelf = myBooks()
    .filter((book) => book.status === 'reading' || book.status === 'tbr')
    .slice(0, 6);
  const list = (trimmed ? [...local, ...fresh.filter((book) => !local.some((own) => sameBook(own, book)))] : shelf).filter(
    (book) => book.id !== exclude,
  );

  return (
    <View style={styles.root}>
      <TextField value={query} onChangeText={setQuery} placeholder={t().search.placeholder} autoCorrect={false} returnKeyType="search" />
      <Text variant="label" color="textSecondary">
        {trimmed
          ? list.length
            ? t().search.results(list.length)
            : searching
              ? t().search.searching
              : t().search.noResults
          : t().club.fromShelf}
      </Text>
      <View style={styles.list}>
        {list.slice(0, 10).map((book) => (
          <ListRow
            key={book.id}
            bare
            leading={<BookCover book={book} width={36} />}
            title={book.title}
            subtitle={[book.author, book.pages ? t().common.pages(book.pages) : ''].filter(Boolean).join(' · ')}
            onPress={() => onPick(book)}
          />
        ))}
      </View>
      {searching ? <ActivityIndicator color={colors.textSecondary} /> : null}
    </View>
  );
}

const deadlines: { key: keyof Strings['club']['deadlines']; days: number | null }[] = [
  { key: 'none', days: null },
  { key: 'twoWeeks', days: 14 },
  { key: 'month', days: 30 },
  { key: 'sixWeeks', days: 42 },
  { key: 'twoMonths', days: 60 },
];

export function deadlineFrom(days: number | null): string | undefined {
  if (days === null) return undefined;
  const date = new Date();
  date.setDate(date.getDate() + days);
  return localIso(date);
}

// When the club means to finish the book.
export function DeadlinePicker({ days, onChange }: { days: number | null; onChange: (days: number | null) => void }) {
  return (
    <View style={styles.chips}>
      {deadlines.map((option) => (
        <Chip key={option.key} label={t().club.deadlines[option.key]} selected={days === option.days} onPress={() => onChange(option.days)} />
      ))}
    </View>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.md,
  },
  list: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowText: {
    flex: 1,
    gap: 1,
  },
  picked: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
