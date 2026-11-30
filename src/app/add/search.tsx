import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, Icon, Screen, showToast, Text, TextField } from '@/components/ui';
import { type Book, catalogue } from '@/data/books';
import { search } from '@/data/discover';
import { BookCover } from '@/features/book/BookCover';
import { useLibrary } from '@/features/library/libraryStore';
import { StatusSheet } from '@/features/library/StatusSheet';
import { colors, radii, spacing, themed } from '@/theme';

export default function AddSearchScreen() {
  const library = useLibrary();
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState<Book | null>(null);
  const results = query.trim() ? search(query) : [];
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
            {results.length ? `${results.length} sonuç` : 'Sonuç yok'}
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
                    {book.author} · {book.pages} sayfa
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

        {query.trim() ? (
          <View style={styles.missing}>
            <Text variant="bodyStrong">Aradığını bulamadın mı?</Text>
            <Text variant="small" color="textSecondary">
              Kendi baskını elle ekleyebilirsin. Eklediğin kitap senin rafında görünür.
            </Text>
            <Button
              variant="secondary"
              label="Elle ekle"
              onPress={() => router.replace({ pathname: '/add/manual', params: { title: query.trim() } })}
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
          if (added) router.replace({ pathname: '/book/[id]', params: { id: added.id } });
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
