import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { CARD_PADDING } from '@/components/ui';
import { bookById } from '@/data/books';
import type { Quote } from '@/features/library/libraryStore';
import { fonts, spacing } from '@/theme';
import { t } from '@/i18n';

const WIDTH = 196;
const HEIGHT = 168;
// Each card sits a little askew, as on a journal page; the same card the
// same way every time.
const tilts = [-2, 1.5, -1, 2, -1.5];

// The reader's latest quotes as the cards they are in their journals: the
// book's spine colour, its ink, the words in italic. Side by side, to be
// swiped through; a tap opens one as a card to share.
export function QuoteStrip({ quotes }: { quotes: (Quote & { bookId: string })[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip} style={styles.scroll}>
      {quotes.map((quote, index) => {
        const book = bookById(quote.bookId);
        if (!book) return null;
        return (
          <Pressable
            key={quote.id}
            accessibilityRole="button"
            accessibilityLabel={`${quote.text}, ${book.title}`}
            onPress={() => router.push({ pathname: '/share/card', params: { bookId: book.id, template: 'quote', quoteId: quote.id } })}
            style={({ pressed }) => [
              styles.card,
              { backgroundColor: book.spine, transform: [{ rotate: `${tilts[index % tilts.length]}deg` }] },
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.text, { color: book.ink }]} numberOfLines={6}>
              “{quote.text}”
            </Text>
            <Text style={[styles.meta, { color: book.ink }]} numberOfLines={1}>
              {book.title.toLocaleUpperCase()}
              {quote.page ? ` · ${t().common.page(quote.page)}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Wide enough for the tilted cards and their shadows.
  scroll: {
    marginHorizontal: -CARD_PADDING,
  },
  strip: {
    gap: spacing.md,
    paddingHorizontal: CARD_PADDING,
    paddingVertical: spacing.md,
  },
  card: {
    width: WIDTH,
    height: HEIGHT,
    padding: spacing.lg,
    borderRadius: 3,
    justifyContent: 'space-between',
    shadowColor: '#1F2422',
    shadowOpacity: 0.18,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  pressed: {
    opacity: 0.85,
  },
  text: {
    fontFamily: fonts.serifItalic,
    fontSize: 15,
    lineHeight: 21,
  },
  meta: {
    fontFamily: fonts.sansStrong,
    fontSize: 10,
    letterSpacing: 0.8,
    opacity: 0.85,
  },
});
