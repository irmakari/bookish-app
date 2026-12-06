import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  BackButton,
  Button,
  EmptyState,
  IconButton,
  ListRow,
  PageHeader,
  Screen,
  SearchField,
  showToast,
} from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { removeFromWishlist, useWishlist } from '@/features/wishlist/wishlistStore';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Folds Turkish letters and case so "cicek" finds "Çiçek".
const fold = (text: string) =>
  text
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i');

// Every book the reader wants to read one day, newest first, with a search
// over titles and authors.
export default function WishlistScreen() {
  useLibrary();
  const ids = useWishlist();
  const [query, setQuery] = useState('');
  const books = ids
    .map((id) => bookById(id))
    .filter((book): book is Book => !!book && book.status === 'none')
    .reverse();
  const shown = query.trim()
    ? books.filter((book) => fold(`${book.title} ${book.author}`).includes(fold(query.trim())))
    : books;
  const waiting = myBooks().filter((book) => book.status === 'tbr').length;

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={t().wishlist.eyebrow}
        title={t().wishlist.title}
        subtitle={books.length ? t().common.books(books.length) : undefined}
      />

      {books.length === 0 ? (
        <EmptyState
          title={t().wishlist.empty}
          body={t().wishlist.emptyBody}
          action={{ label: t().wishlist.browse, onPress: () => router.navigate('/feed') }}
        />
      ) : (
        <>
          <SearchField value={query} onChangeText={setQuery} placeholder={t().wishlist.search} />

          <View>
            {shown.map((book) => (
              <ListRow
                key={book.id}
                bare
                leading={<BookCover book={book} width={44} />}
                title={book.title}
                subtitle={book.author}
                onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id, closed: '1' } })}
                trailing={
                  <IconButton
                    plain
                    icon="heart"
                    filled
                    label={t().wishlist.remove(book.title)}
                    onPress={() => {
                      removeFromWishlist(book.id);
                      showToast(t().wishlist.removed);
                    }}
                  />
                }
              />
            ))}
          </View>

          {shown.length === 0 ? (
            <EmptyState title={t().wishlist.notFound} body={t().wishlist.notOnList(query.trim())} />
          ) : null}

          {books.length + waiting >= 2 ? (
            <Button variant="secondary" icon="sparkle" label={t().wishlist.spinWheel} onPress={() => router.push('/wheel')} />
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
}));
