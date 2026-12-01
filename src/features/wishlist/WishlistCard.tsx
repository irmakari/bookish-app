import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, Card, CARD_PADDING, CardHeader, Icon, Text } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { spacing, themed } from '@/theme';

import { useWishlist } from './wishlistStore';

// The reader's wish list on their profile, and the wheel for when they
// cannot choose between it and what is waiting on their shelf.
export function WishlistCard() {
  useLibrary();
  const ids = useWishlist();
  const books = ids.map((id) => bookById(id)).filter((book): book is Book => !!book && book.status === 'none');
  const waiting = myBooks().filter((book) => book.status === 'tbr').length;
  const choices = books.length + waiting;

  return (
    <Card onPress={() => router.push('/wishlist')} accessibilityLabel="İstek listen">
      <CardHeader
        kicker="Bir gün okumak istediklerin"
        title="İstek listen"
        trailing={
          <View style={styles.more}>
            {books.length ? (
              <Text variant="caption" color="textSecondary">
                {books.length} kitap
              </Text>
            ) : null}
            <Icon name="chevronRight" size={18} color="textMuted" />
          </View>
        }
      />

      {books.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.rail}>
          {books.map((book) => (
            <Pressable
              key={book.id}
              accessibilityRole="button"
              accessibilityLabel={book.title}
              onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id, closed: '1' } })}
              style={({ pressed }) => [styles.book, pressed && styles.pressed]}
            >
              <BookCover book={book} width={64} />
              <Text variant="caption" numberOfLines={2}>
                {book.title}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.empty}>
          <Icon name="heart" size={18} color="textMuted" />
          <Text variant="small" color="textSecondary" style={styles.emptyText}>
            Bir kitabın sayfasında “İstek listeme ekle”ye dokununca burada birikir.
          </Text>
        </View>
      )}

      {choices >= 2 ? (
        <Button variant="secondary" label="Kararsız mısın? Çarkı çevir" onPress={() => router.push('/wheel')} />
      ) : null}
    </Card>
  );
}

const styles = themed(() => ({
  // Runs to the card's edges; matches Card's own padding.
  bleed: {
    marginHorizontal: -CARD_PADDING,
  },
  rail: {
    gap: spacing.md,
    paddingHorizontal: CARD_PADDING,
  },
  book: {
    width: 72,
    gap: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  empty: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyText: {
    flex: 1,
  },
}));
