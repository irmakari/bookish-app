import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { BackButton, Button, Icon, ListRow, PageHeader, Screen, SearchField, SectionHeader, showToast, Text } from '@/components/ui';
import { type Book, catalogue } from '@/data/books';
import { search } from '@/data/discover';
import { BookCover } from '@/features/book/BookCover';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { StatusSheet } from '@/features/library/StatusSheet';
import { matchesQuery, rankByQuery, sameBook } from '@/lib/bookMatch';
import { searchBooks } from '@/lib/bookSearch';
import { finishFlow } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// The same book, or another edition of it.
const twins = (a: Book, b: Book) => a.id === b.id || sameBook(a, b);

export default function AddSearchScreen() {
  const library = useLibrary();
  // Keşfet sends what the reader typed when it found nothing.
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(params.q ?? '');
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
        .then((books) => {
          if (!current) return;
          setOnline({ query: trimmed, books });
          setFailed(null);
        })
        .catch(() => current && setFailed(trimmed));
    }, 400);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [trimmed]);

  // The reader's own books first, so one already on the shelf is seen as
  // such, then the catalogue, then what was found online; each book once.
  const shelf = myBooks();
  const own = trimmed ? matchesQuery(shelf, trimmed) : [];
  const local = [...own, ...(trimmed ? search(query) : []).filter((book) => !own.some((mine) => twins(mine, book)))];
  const fresh = online?.query === trimmed ? rankByQuery(online.books, trimmed) : [];
  const results = [...local, ...fresh.filter((book) => !local.some((known) => twins(known, book)))];
  // The copy on the shelf, whichever edition this row is.
  const onShelf = (book: Book) => (library.entries[book.id] ? book : shelf.find((mine) => sameBook(mine, book)));
  const searching = trimmed.length >= 2 && online?.query !== trimmed && failed !== trimmed;
  // Before typing, a few popular picks to tap straight away.
  const popular = catalogue.filter((book) => !onShelf(book)).slice(0, 6);
  const list = query.trim() ? results : popular;

  return (
    <View style={styles.root}>
      <Screen scroll contentStyle={styles.content}>
        <BackButton />
        <PageHeader style={styles.header} eyebrow={t().add.eyebrow} title={t().search.title} />
        <SearchField value={query} onChangeText={setQuery} placeholder={t().search.placeholder} autoFocus />

        <SectionHeader
          title={
            query.trim()
              ? results.length
                ? t().search.results(results.length)
                : searching
                  ? t().search.searching
                  : t().search.noResults
              : t().search.popular
          }
        />

        <View style={styles.list}>
          {list.map((book) => {
            const mine = onShelf(book);
            const owned = !!mine;
            const open = () => router.push({ pathname: '/book/[id]', params: { id: (mine ?? book).id } });
            return (
              // Tapping the book opens its page to look it over; the round
              // button beside it adds it straight away.
              <ListRow
                key={book.id}
                bare
                leading={<BookCover book={book} width={40} />}
                title={book.title}
                subtitle={[book.author, book.publisher, book.year ? String(book.year) : ''].filter(Boolean).join(' · ')}
                onPress={open}
                accessibilityHint={t().search.opensPage}
                trailing={
                  owned ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={t().search.onShelfLabel(book.title)} onPress={open} style={styles.owned}>
                    <Icon name="check" size={14} color="accent" strokeWidth={2} />
                    <Text variant="caption" color="accent">
                      {t().search.onShelf}
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t().search.addLabel(book.title)}
                    onPress={() => setAdding(book)}
                    hitSlop={spacing.sm}
                    style={({ pressed }) => [styles.plus, pressed && styles.plusPressed]}
                  >
                    <Icon name="plus" size={16} color="textOnAccent" strokeWidth={2} />
                  </Pressable>
                  )
                }
              />
            );
          })}
        </View>

        {searching ? <ActivityIndicator color={colors.textSecondary} /> : null}
        {failed === trimmed ? (
          <Text variant="small" color="textSecondary">
            {t().search.offline}
          </Text>
        ) : null}

        {trimmed.length >= 2 && !searching ? (
          <View style={styles.missing}>
            <Text variant="bodyStrong">{t().search.notFound}</Text>
            <Text variant="small" color="textSecondary">
              {t().search.notFoundBody}
            </Text>
            <Button
              variant="secondary"
              label={t().add.manual}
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
          showToast(t().book.added);
          if (added) finishFlow({ pathname: '/book/[id]', params: { id: added.id } });
        }}
        onHobby={() => {
          const added = adding;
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
    marginTop: -spacing.md,
  },
  list: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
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
  plusPressed: {
    backgroundColor: colors.accentPressed,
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
