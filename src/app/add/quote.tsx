import { router } from 'expo-router';
import { BackButton, EmptyState, ListGroup, ListRow, PageHeader, Screen } from '@/components/ui';
import { BookCover } from '@/features/book/BookCover';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { finishFlow } from '@/lib/navigation';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Which book the quote is from: the ones being read first.
export default function QuoteBookScreen() {
  useLibrary();
  const order = { reading: 0, dnf: 1, read: 2, tbr: 3, none: 4 };
  const books = myBooks().sort((a, b) => order[a.status] - order[b.status]);

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={t().scan.quoteEyebrow} title={t().scan.quoteTitle} />
      {books.length === 0 ? (
        <EmptyState
          title={t().scan.emptyShelf}
          body={t().scan.emptyShelfBody}
          action={{ label: t().tabs.addBook, onPress: () => router.replace('/add/search') }}
        />
      ) : (
        <ListGroup>
          {books.map((book) => (
            <ListRow
              key={book.id}
              leading={<BookCover book={book} width={36} />}
              title={book.title}
              subtitle={book.author}
              chevron={false}
              onPress={() => finishFlow({ pathname: '/journal/[id]', params: { id: book.id, add: 'quote' } })}
            />
          ))}
        </ListGroup>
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
