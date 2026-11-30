import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Chip, Icon, Screen, Text } from '@/components/ui';
import { type Book, moodLabel } from '@/data/books';
import {
  byMood,
  cityThisWeek,
  classics,
  forYou,
  type MoodFilter,
  search,
} from '@/data/discover';
import { BookCover } from '@/features/book/BookCover';
import { readingWithFriends, useFeedState } from '@/features/feed/feedStore';
import { useLibrary } from '@/features/library/libraryStore';
import { colors, fonts, radii, sizes, spacing, themed } from '@/theme';

const moods: { value: MoodFilter; label: string }[] = [
  { value: 'huzunlu', label: moodLabel.huzunlu },
  { value: 'merak', label: moodLabel.merak },
  { value: 'hafif', label: moodLabel.hafif },
  { value: 'yogun', label: moodLabel.yogun },
  { value: 'komik', label: moodLabel.komik },
  { value: 'kisa', label: '200 sayfadan kısa' },
];

const open = (book: Book) => router.push({ pathname: '/book/[id]', params: { id: book.id } });

export default function DiscoverScreen() {
  const social = useFeedState();
  const rising = readingWithFriends(social);
  useLibrary();
  const [query, setQuery] = useState('');
  const [mood, setMood] = useState<MoodFilter | null>(null);
  const results = search(query);
  const suggestions = forYou();

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <Text variant="eyebrow" color="textSecondary">
          Sıradaki kitabın
        </Text>
        <Text variant="display" accessibilityRole="header">
          Keşfet
        </Text>
      </View>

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
        <View style={styles.section}>
          <Text variant="subheading">{results.length ? `${results.length} sonuç` : 'Sonuç yok'}</Text>
          {results.map((book) => (
            <BookRow key={book.id} book={book} detail={book.author} />
          ))}
          {results.length === 0 ? (
            <Text color="textSecondary">Aradığını bulamadıysan barkodla ya da kapağın fotoğrafıyla ekleyebilirsin.</Text>
          ) : null}
        </View>
      ) : (
        <>
          {suggestions.length ? (
          <View style={styles.section}>
            <Text variant="subheading">Senin için</Text>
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
                  {/* Why, written in the margin by hand. */}
                  <Text variant="hand" color="textSecondary" style={styles.because} numberOfLines={3}>
                    {pick.reason}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
          ) : null}

          <View style={styles.section}>
            <Text variant="subheading">Nasıl bir kitap istiyorsun?</Text>
            <View style={styles.moods}>
              {moods.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  selected={mood === option.value}
                  onPress={() => setMood(mood === option.value ? null : option.value)}
                />
              ))}
            </View>
            {mood ? (
              <View style={styles.grid}>
                {byMood(mood).map((book) => (
                  <Pressable
                    key={book.id}
                    accessibilityRole="button"
                    accessibilityLabel={book.title}
                    onPress={() => open(book)}
                    style={({ pressed }) => [styles.gridItem, pressed && styles.pressed]}
                  >
                    <BookCover book={book} width={96} />
                    <Text variant="caption" numberOfLines={2}>
                      {book.title}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </View>

          {rising.length ? (
          <View style={styles.section}>
            <Text variant="subheading">Arkadaşların şu an okuyor</Text>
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
          </View>
          ) : null}

          <View style={styles.section}>
            <View>
              <Text variant="subheading">İstanbul’da bu hafta</Text>
              <Text variant="small" color="textSecondary">
                Şehrindeki okurların en çok okuduğu kitaplar
              </Text>
            </View>
            <View style={styles.ranked}>
              {cityThisWeek.map((entry, index) => (
                <Pressable
                  key={entry.book.id}
                  accessibilityRole="button"
                  onPress={() => open(entry.book)}
                  style={({ pressed }) => [styles.rankRow, pressed && styles.rowPressed]}
                >
                  <Text style={styles.rank}>{index + 1}</Text>
                  <BookCover book={entry.book} width={40} />
                  <View style={styles.rankText}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {entry.book.title}
                    </Text>
                    <Text variant="small" color="textSecondary" numberOfLines={1}>
                      {entry.book.author} · {entry.readers.toLocaleString('tr-TR')} okur
                    </Text>
                  </View>
                  <Text variant="label" color={entry.change > 0 ? 'accent' : 'textMuted'}>
                    {entry.change > 0 ? `↑${entry.change}` : entry.change < 0 ? `↓${-entry.change}` : '–'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <View>
              <Text variant="subheading">Türk edebiyatının klasikleri</Text>
              <Text variant="small" color="textSecondary">
                Editörün rafından
              </Text>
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
    </Screen>
  );
}

function BookRow({ book, detail }: { book: Book; detail: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => open(book)}
      style={({ pressed }) => [styles.rankRow, styles.resultRow, pressed && styles.rowPressed]}
    >
      <BookCover book={book} width={40} />
      <View style={styles.rankText}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {book.title}
        </Text>
        <Text variant="small" color="textSecondary" numberOfLines={1}>
          {detail}
        </Text>
      </View>
      <Icon name="chevronRight" size={18} color="textMuted" />
    </Pressable>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    gap: 2,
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
    fontFamily: fonts.sans,
    fontSize: 16,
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
  because: {
    marginTop: spacing.xs,
    fontSize: 17,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.8,
  },
  moods: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginTop: spacing.sm,
  },
  gridItem: {
    width: 96,
    gap: 6,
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
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resultRow: {},
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  rank: {
    width: 22,
    fontFamily: fonts.serifBold,
    fontSize: 22,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  rankText: {
    flex: 1,
    gap: 1,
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
