import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { BackButton, Button, Icon, Screen, showToast, Text, TextField } from '@/components/ui';
import { type Book, catalogue } from '@/data/books';
import { search } from '@/data/discover';
import { BookCover } from '@/features/book/BookCover';
import { useLibrary } from '@/features/library/libraryStore';
import { StatusSheet } from '@/features/library/StatusSheet';
import { searchBooks } from '@/lib/bookSearch';
import { finishFlow } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';

// Same book whatever the edition: title and first author, loosely.
const sameBook = (a: Book, b: Book) =>
  a.title.toLocaleLowerCase('tr-TR') === b.title.toLocaleLowerCase('tr-TR') &&
  a.author.split(',')[0].trim().toLocaleLowerCase('tr-TR') === b.author.split(',')[0].trim().toLocaleLowerCase('tr-TR');

export default function AddSearchScreen() {
  const library = useLibrary();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState<Book | null>(null);
  const trimmed = query.trim();
  const [online, setOnline] = useState<{ query: string; books: Book[] } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  // Asks the book databases once typing pauses.
  useEffect(() => {
    if (trimmed.length < 2) return;
    let current = true;
    const timer = setTimeout(() => {
      searchBooks(trimmed)
        .then((books) => current && setOnline({ query: trimmed, books }))
        .catch(() => current && setFailed(trimmed));
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [trimmed]);

  const local = trimmed ? search(query) : [];
  const fresh = online?.query === trimmed ? online.books : [];
  const results = [...local, ...fresh.filter((book) => !local.some((own) => sameBook(own, book)))];
  const searching = trimmed.length >= 2 && online?.query !== trimmed && failed !== trimmed;
  // Before typing, a few popular picks to tap straight away.
  const popular = catalogue.filter((book) => !library.entries[book.id]).slice(0, 6);
  const list = query.trim() ? results : popular;

  return (
    <View style={styles.root}>
      <Screen scroll contentStyle={styles.content}>
        <BackButton />
        <View style={styles.header}>
          <Text variant="eyebrow" color="textSecondary">
            Rafına ekle
          </Text>
          <Text variant="title">Kitap ara</Text>
        </View>
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder="Kitap adı ya da yazar"
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
        />

        {query.trim() ? (
          <Text variant="label" color="textSecondary">
            {results.length ? `${results.length} sonuç` : searching ? 'Aranıyor…' : 'Sonuç yok'}
          </Text>
        ) : (
          <Text variant="label" color="textSecondary">
            Popüler
          </Text>
        )}

        <View style={styles.list}>
          {list.map((book) => {
            const owned = !!library.entries[book.id];
            return (
              <Pressable
                key={book.id}
                accessibilityRole="button"
                onPress={() => (owned ? router.push({ pathname: '/book/[id]', params: { id: book.id } }) : setAdding(book))}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <BookCover book={book} width={40} />
                <View style={styles.rowText}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {book.title}
                  </Text>
                  <Text variant="small" color="textSecondary" numberOfLines={1}>
                    {[book.author, book.publisher, book.year ? String(book.year) : ''].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {owned ? (
                  <View style={styles.owned}>
                    <Icon name="check" size={14} color="accent" strokeWidth={2} />
                    <Text variant="caption" color="accent">
                      Rafında
                    </Text>
                  </View>
                ) : (
                  <View style={styles.plus}>
                    <Icon name="plus" size={16} color="textOnAccent" strokeWidth={2} />
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {searching ? <ActivityIndicator color={colors.textSecondary} /> : null}
        {failed === trimmed ? (
          <Text variant="small" color="textSecondary">
            Kitap veritabanına ulaşılamadı. İnternetini kontrol et; aradığını elle de ekleyebilirsin.
          </Text>
        ) : null}

        {query.trim() && !searching ? (
          <View style={styles.missing}>
            <Text variant="bodyStrong">Aradığını bulamadın mı?</Text>
            <Text variant="small" color="textSecondary">
              Kendi baskını elle ekleyebilirsin. Eklediğin kitap senin rafında görünür.
            </Text>
            <Button
              variant="secondary"
              label="Elle ekle"
              onPress={() => router.push({ pathname: '/add/manual', params: { title: query.trim() } })}
            />
          </View>
        ) : null}
      </Screen>

      <StatusSheet
        book={adding}
        onClose={() => setAdding(null)}
        onPicked={() => {
          const added = adding;
          showToast('Rafına eklendi');
          if (added) finishFlow({ pathname: '/book/[id]', params: { id: added.id } });
        }}
      />
    </View>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.lg,
  },
  header: {
    gap: 2,
    marginTop: -spacing.md,
  },
  list: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  rowText: {
    flex: 1,
    gap: 1,
  },
  owned: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  plus: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  missing: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.frame,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
}));
