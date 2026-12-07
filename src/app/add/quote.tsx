import { router } from 'expo-router';
import { useState } from 'react';

import { BackButton, EmptyState, ListGroup, ListRow, PageHeader, Screen, SearchField, Text } from '@/components/ui';
import { statusLabel } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { matchesQuery } from '@/lib/bookMatch';
import { finishFlow } from '@/lib/navigation';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// A shelf longer than this gets a box to find the book by name.
const SEARCH_FROM = 8;

// Which book the quote is from: the ones being read first.
export default function QuoteBookScreen() {
  useLibrary();
  const [query, setQuery] = useState('');
  const order = { reading: 0, dnf: 1, read: 2, tbr: 3, none: 4 };
  const all = myBooks().sort((a, b) => order[a.status] - order[b.status]);
  const books = query.trim() ? matchesQuery(all, query) : all;

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={t().scan.quoteEyebrow} title={t().scan.quoteTitle} />
      {all.length === 0 ? (
        <EmptyState
          title={t().scan.emptyShelf}
          body={t().scan.emptyShelfBody}
          action={{ label: t().tabs.addBook, onPress: () => router.replace('/add/search') }}
        />
      ) : (
        <>
          {all.length > SEARCH_FROM ? (
            <SearchField value={query} onChangeText={setQuery} placeholder={t().search.placeholder} />
          ) : null}
          {books.length ? (
            <ListGroup>
              {books.map((book) => (
                <ListRow
                  key={book.id}
                  leading={<BookCover book={book} width={36} />}
                  title={book.title}
                  // Where it is on the shelf, so the order makes sense.
                  subtitle={`${book.author} · ${statusLabel[book.status]}`}
                  chevron={false}
                  onPress={() => finishFlow({ pathname: '/journal/[id]', params: { id: book.id, add: 'quote' } })}
                />
              ))}
            </ListGroup>
          ) : (
            <Text variant="small" color="textSecondary">
              {t().search.noResults}
            </Text>
          )}
        </>
      )}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  header: {
    marginTop: -spacing.md,
  },
}));
