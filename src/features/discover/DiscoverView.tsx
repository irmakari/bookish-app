import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Icon, ListRow, Section, SectionHeader, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { cityThisWeek, classics, forYou, search } from '@/data/discover';
import { BookCover } from '@/features/book/BookCover';
import { readingWithFriends, useFeedState } from '@/features/feed/feedStore';
import { useLibrary } from '@/features/library/libraryStore';
import { colors, radii, sizes, spacing, themed, typography } from '@/theme';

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
      <View style={styles.search}>
        <Icon name="search" size={20} color="textMuted" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Kitap ya da yazar ara"
          placeholderTextColor={colors.placeholder}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {query ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Aramayı temizle" onPress={() => setQuery('')}>
            <Icon name="close" size={18} color="textMuted" />
          </Pressable>
        ) : null}
      </View>

      {query ? (
        <Section title={results.length ? `${results.length} sonuç` : 'Sonuç yok'}>
          {results.map((book) => (
            <BookRow key={book.id} book={book} detail={book.author} />
          ))}
          {results.length === 0 ? (
            <Text color="textSecondary">Aradığını bulamadıysan barkodla ya da kapağın fotoğrafıyla ekleyebilirsin.</Text>
          ) : null}
        </Section>
      ) : (
        <>
          {suggestions.length ? (
          <Section title="Senin için">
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
                </Pressable>
              ))}
            </ScrollView>
          </Section>
          ) : null}

          {rising.length ? (
          <Section title="Arkadaşların şu an okuyor">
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
                      ? `${entry.readers[0].name} okuyor`
                      : `${entry.readers[0].name} ve ${entry.readers.length - 1} arkadaşın`}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </Section>
          ) : null}

          <View style={styles.section}>
            <View>
              <SectionHeader title="İstanbul’da bu hafta" subtitle="Şehrindeki okurların en çok okuduğu kitaplar" />
            </View>
            <View style={styles.ranked}>
              {cityThisWeek.map((entry, index) => (
                <ListRow
                  key={entry.book.id}
                  bare
                  onPress={() => open(entry.book)}
                  leading={
                    <View style={styles.rankLead}>
                      <Text variant="bookTitleSmall" color="textSecondary" align="center" style={styles.rank}>
                        {index + 1}
                      </Text>
                      <BookCover book={entry.book} width={40} />
                    </View>
                  }
                  title={entry.book.title}
                  subtitle={`${entry.book.author} · ${entry.readers.toLocaleString('tr-TR')} okur`}
                  trailing={
                    <Text variant="label" color={entry.change > 0 ? 'accent' : 'textMuted'}>
                      {entry.change > 0 ? `↑${entry.change}` : entry.change < 0 ? `↓${-entry.change}` : '–'}
                    </Text>
                  }
                />
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <View>
              <SectionHeader title="Türk edebiyatının klasikleri" subtitle="Editörün rafından" />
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
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: sizes.control,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: colors.text,
    // No focus ring on web; the pill itself is the field.
    outlineWidth: 0,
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
  ranked: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rankLead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rank: {
    width: 22,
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
