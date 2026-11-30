import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BackButton, Button, Screen, Text } from '@/components/ui';
import { BookCover } from '@/features/book/BookCover';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { finishFlow } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';

// Which book the quote is from: the ones being read first.
export default function QuoteBookScreen() {
  useLibrary();
  const order = { reading: 0, dnf: 1, read: 2, tbr: 3, none: 4 };
  const books = myBooks().sort((a, b) => order[a.status] - order[b.status]);

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <View style={styles.header}>
        <Text variant="eyebrow" color="textSecondary">
          Alıntı ekle
        </Text>
        <Text variant="title">Hangi kitaptan?</Text>
      </View>
      {books.length === 0 ? (
        <View style={styles.empty}>
          <Text color="textSecondary">Rafında henüz kitap yok. Önce bir kitap ekle.</Text>
          <Button label="Kitap ekle" onPress={() => router.replace('/add/search')} />
        </View>
      ) : (
        <View style={styles.list}>
          {books.map((book) => (
            <Pressable
              key={book.id}
              accessibilityRole="button"
              onPress={() => finishFlow({ pathname: '/journal/[id]', params: { id: book.id, add: 'quote' } })}
              style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
            >
              <BookCover book={book} width={36} />
              <View style={styles.rowText}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {book.title}
                </Text>
                <Text variant="small" color="textSecondary" numberOfLines={1}>
                  {book.author}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  header: {
    gap: 2,
    marginTop: -spacing.md,
  },
  empty: {
    gap: spacing.md,
  },
  list: {
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  rowText: {
    flex: 1,
    gap: 1,
  },
}));
