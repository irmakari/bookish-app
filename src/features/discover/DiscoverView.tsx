import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, ListRow, SearchField, Section, SectionHeader, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { classics, forYou, search } from '@/data/discover';
import { BookCover } from '@/features/book/BookCover';
import { readingWithFriends, useFeedState } from '@/features/feed/feedStore';
import { useLibrary } from '@/features/library/libraryStore';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

const open = (book: Book) => router.push({ pathname: '/book/[id]', params: { id: book.id } });

// Finding the next book: search, picks for the reader, moods, what friends
// and the city are reading. Shown on the "Keşfet" side of the feed.
export function DiscoverView() {
  const social = useFeedState();
  const rising = readingWithFriends(social);
  useLibrary();
  const [query, setQuery] = useState('');
  const results = search(query);
  const suggestions = forYou();

  return (
    <View style={styles.content}>
      <SearchField value={query} onChangeText={setQuery} placeholder={t().discover.search} />

      {query ? (
        <Section title={results.length ? t().discover.results(results.length) : t().discover.noResults}>
          {results.map((book) => (
            <BookRow key={book.id} book={book} detail={book.author} />
          ))}
          {results.length === 0 ? <Text color="textSecondary">{t().discover.notFound}</Text> : null}
          {/* Keşfet knows a chosen few; every other book is a search away. */}
          <Button
            variant={results.length ? 'quiet' : 'secondary'}
            label={t().discover.searchAll}
            onPress={() => router.push({ pathname: '/add/search', params: { q: query.trim() } })}
          />
        </Section>
      ) : (
        <>
          {suggestions.length ? (
          <Section title={t().discover.forYou}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bleed}
              contentContainerStyle={styles.rail}
            >
              {suggestions.map((pick) => (
                <Pressable
                  key={pick.book.id}
                  accessibilityRole="button"
                  onPress={() => open(pick.book)}
                  style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
                >
                  {/* The cover stands on the page by itself, lifted by its shadow. */}
                  <View style={styles.pickCover}>
                    <BookCover book={pick.book} width={124} />
                  </View>
                  <Text variant="bookTitleSmall" numberOfLines={2}>
                    {pick.book.title}
                  </Text>
                  <Text variant="small" color="textSecondary" numberOfLines={1}>
                    {pick.book.author}
                  </Text>
                  <Text variant="caption" color="textMuted" numberOfLines={3}>
                    {pick.reason}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </Section>
          ) : null}

          {rising.length ? (
          <Section title={t().discover.friendsReading}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bleed}
              contentContainerStyle={styles.rail}
            >
              {rising.map((entry) => (
                <Pressable
                  key={entry.book.id}
                  accessibilityRole="button"
                  onPress={() => open(entry.book)}
                  style={({ pressed }) => [styles.rising, pressed && styles.pressed]}
                >
                  <BookCover book={entry.book} width={84} />
                  <View style={styles.faces}>
                    {entry.readers.map((friend, index) => (
                      <View key={friend.id} style={[styles.face, index > 0 && styles.faceOverlap]}>
                        <Text variant="caption" color="accentPressed">
                          {friend.name.charAt(0)}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Text variant="caption" color="textSecondary" numberOfLines={2}>
                    {entry.readers.length === 1
                      ? t().discover.oneReading(entry.readers[0].name)
                      : t().discover.manyReading(entry.readers[0].name, entry.readers.length - 1)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </Section>
          ) : null}

          <View style={styles.section}>
            <View>
              <SectionHeader title={t().discover.classics} subtitle={t().discover.editorsShelf} />
            </View>
            <View style={styles.editorShelf}>
              {[classics.slice(0, 4), classics.slice(4)].map((row, index) => (
                <View key={index}>
                  <View style={styles.editorRow}>
                    {row.map((book) => (
                      <Pressable
                        key={book.id}
                        accessibilityRole="button"
                        accessibilityLabel={book.title}
                        onPress={() => open(book)}
                        style={({ pressed }) => [pressed && { transform: [{ translateY: -6 }] }]}
                      >
                        <BookCover book={book} width={58} />
                      </Pressable>
                    ))}
                  </View>
                  <View style={styles.editorBoard} />
                </View>
              ))}
            </View>
          </View>
        </>
      )}
    </View>
  );
}

function BookRow({ book, detail }: { book: Book; detail: string }) {
  return <ListRow bare leading={<BookCover book={book} width={40} />} title={book.title} subtitle={detail} onPress={() => open(book)} />;
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  section: {
    gap: spacing.md,
  },
  bleed: {
    marginHorizontal: -spacing.screen,
  },
  rail: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
  },
  pick: {
    width: 156,
    gap: 2,
  },
  pickCover: {
    alignSelf: 'flex-start',
    marginBottom: spacing.md,
    shadowColor: colors.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
  },
  pressed: {
    opacity: 0.8,
  },
  rising: {
    width: 104,
    gap: 6,
  },
  faces: {
    flexDirection: 'row',
  },
  face: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.background,
    backgroundColor: colors.highlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceOverlap: {
    marginLeft: -8,
  },
  editorShelf: {
    paddingHorizontal: spacing.lg,
    borderRadius: radii.control,
    backgroundColor: colors.caseBack,
    overflow: 'hidden',
  },
  editorRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingBottom: 2,
  },
  editorBoard: {
    height: 10,
    marginHorizontal: -spacing.lg,
    backgroundColor: colors.caseShelf,
  },
}));
