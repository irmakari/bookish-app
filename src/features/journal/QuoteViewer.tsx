import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Button } from '@/components/ui';
import type { Book } from '@/data/books';
import { tapFeedback } from '@/lib/haptics';
import { fonts, spacing } from '@/theme';
import { t } from '@/i18n';

import type { JournalItem } from './journalModel';

type PhotoQuote = Extract<JournalItem, { kind: 'quote' }>;

// A quote's polaroid lifted off the page: the photo of the page in front,
// and turned over, the quote in full written on the back.
export function QuoteViewer({ item, book, onClose, onEdit }: { item: PhotoQuote; book: Book; onClose: () => void; onEdit: () => void }) {
  const screen = useWindowDimensions();
  const width = Math.min(screen.width * 0.78, 340);
  const height = width * 1.16;
  const turned = useSharedValue(0);
  const [back, setBack] = useState(false);

  const turn = () => {
    tapFeedback();
    setBack(!back);
    turned.set(withTiming(back ? 0 : 1, { duration: 420 }));
  };
  const front = useAnimatedStyle(() => ({
    opacity: turned.value < 0.5 ? 1 : 0,
    transform: [{ perspective: 1200 }, { rotateY: `${turned.value * 180}deg` }],
  }));
  const reverse = useAnimatedStyle(() => ({
    opacity: turned.value < 0.5 ? 0 : 1,
    transform: [{ perspective: 1200 }, { rotateY: `${turned.value * 180 - 180}deg` }],
  }));

  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} style={styles.root}>
      <Pressable accessibilityLabel={t().common.close} style={StyleSheet.absoluteFill} onPress={onClose} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={back ? t().journal.turnToPhoto : t().journal.turnToQuote}
        onPress={turn}
        style={{ width, height }}
      >
        <Animated.View style={[styles.card, styles.polaroid, { width, height, padding: width * 0.06 }, front]} pointerEvents="none">
          <Image source={{ uri: item.photoUri }} style={{ width: width * 0.88, height: width * 0.88, backgroundColor: '#ddd' }} contentFit="cover" />
          <Text style={styles.frontHint} numberOfLines={1}>
            {item.page ? `${t().common.page(item.page)} · ` : ''}
            {t().journal.turnHint}
          </Text>
        </Animated.View>
        <Animated.View style={[styles.card, styles.back, { width, height, padding: width * 0.08 }, reverse]}>
          <ScrollView contentContainerStyle={styles.backContent} showsVerticalScrollIndicator={false}>
            <Text style={styles.backQuote}>“{item.text}”</Text>
          </ScrollView>
          <Text style={styles.backMeta} numberOfLines={1}>
            {book.title}
            {item.page ? ` · ${t().common.page(item.page)}` : ''}
          </Text>
        </Animated.View>
      </Pressable>
      <View style={[styles.actions, { width }]}>
        <Button variant="secondary" label={t().journal.edit} onPress={onEdit} style={styles.action} />
        <Button label={t().common.close} onPress={onClose} style={styles.action} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(20,18,16,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    zIndex: 50,
  },
  card: {
    position: 'absolute',
    top: 0,
    left: 0,
    backfaceVisibility: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  polaroid: {
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
  },
  frontHint: {
    // The hand's last letter leans past its box.
    paddingRight: 6,
    marginTop: spacing.md,
    fontFamily: fonts.hand,
    fontSize: 18,
    color: '#5C625E',
  },
  back: {
    backgroundColor: '#FBF7EE',
    justifyContent: 'space-between',
  },
  backContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  backQuote: {
    paddingRight: 6,
    fontFamily: fonts.hand,
    fontSize: 22,
    lineHeight: 28,
    color: '#2B302D',
  },
  backMeta: {
    paddingRight: 6,
    marginTop: spacing.md,
    fontFamily: fonts.handStrong,
    fontSize: 16,
    color: '#8A908B',
    textAlign: 'right',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
