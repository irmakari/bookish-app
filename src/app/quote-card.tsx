import * as Sharing from 'expo-sharing';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Share, Text as RNText, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { Button, Chip, IconButton, Screen, showToast, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { useLibrary } from '@/features/library/libraryStore';
import { fonts, radii, spacing, themed } from '@/theme';
import { goBack } from '@/lib/navigation';

type Look = 'book' | 'paper' | 'night' | 'kraft';
type Face = 'serif' | 'sans' | 'hand';

const looks: { value: Look; label: string }[] = [
  { value: 'book', label: 'Kitabın rengi' },
  { value: 'paper', label: 'Kâğıt' },
  { value: 'night', label: 'Gece' },
  { value: 'kraft', label: 'Kraft' },
];

const faces: { value: Face; label: string }[] = [
  { value: 'serif', label: 'Klasik' },
  { value: 'sans', label: 'Sade' },
  { value: 'hand', label: 'El yazısı' },
];

// A story-sized card of one quote, in the book's colours, to share.
export default function QuoteCardScreen() {
  const { bookId, quoteId } = useLocalSearchParams<{ bookId: string; quoteId: string }>();
  const library = useLibrary();
  const book = bookById(bookId);
  const quote = library.entries[bookId]?.quotes.find((q) => q.id === quoteId);
  const [look, setLook] = useState<Look>('book');
  const [face, setFace] = useState<Face>('serif');
  const [busy, setBusy] = useState(false);
  const card = useRef<View>(null);
  const screen = useWindowDimensions();
  const width = Math.min(screen.width - spacing.screen * 2, 300);

  if (!book || !quote) {
    return (
      <Screen>
        <Text>Bu alıntı bulunamadı.</Text>
        <Button label="Geri dön" onPress={() => goBack()} />
      </Screen>
    );
  }

  const palette = {
    book: { background: book.spine, ink: book.ink },
    paper: { background: '#F4EDE2', ink: '#2A1F1A' },
    night: { background: '#1C1411', ink: '#F1E7DA' },
    kraft: { background: '#C8A27A', ink: '#2A1F1A' },
  }[look];

  const fontFamily = face === 'serif' ? fonts.serifItalic : face === 'sans' ? fonts.sansMedium : fonts.hand;
  const base = face === 'hand' ? 30 : 24;
  const size = quote.text.length > 180 ? base * 0.75 : quote.text.length > 100 ? base * 0.88 : base;

  const share = async () => {
    setBusy(true);
    try {
      if (Platform.OS === 'web') throw new Error('web');
      const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile' });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Alıntıyı paylaş' });
      } else {
        showToast('Bu cihazda paylaşım kullanılamıyor');
      }
    } catch {
      // No image on the web: share the words instead.
      await Share.share({ message: `“${quote.text}” — ${book.title}, ${book.author}` }).catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <IconButton icon="close" label="Kapat" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        <Text variant="subheading">Alıntı kartı</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.stage}>
        <View
          ref={card}
          collapsable={false}
          style={[styles.card, { width, height: width * (16 / 9), backgroundColor: palette.background }]}
        >
          <RNText style={[styles.mark, { color: palette.ink }]}>“</RNText>
          <RNText style={[styles.quote, { color: palette.ink, fontFamily, fontSize: size, lineHeight: size * 1.35 }]}>
            {quote.text}
          </RNText>
          <View style={styles.foot}>
            <View style={[styles.rule, { backgroundColor: palette.ink }]} />
            <RNText style={[styles.title, { color: palette.ink }]}>{book.title}</RNText>
            <RNText style={[styles.author, { color: palette.ink }]}>
              {book.author}
              {quote.page ? ` · s. ${quote.page}` : ''}
            </RNText>
            <RNText style={[styles.brand, { color: palette.ink }]}>bookish</RNText>
          </View>
        </View>
      </View>

      <View style={styles.group}>
        <Text variant="eyebrow" color="textSecondary">
          Arka plan
        </Text>
        <View style={styles.chips}>
          {looks.map((option) => (
            <Chip key={option.value} label={option.label} selected={look === option.value} onPress={() => setLook(option.value)} />
          ))}
        </View>
      </View>
      <View style={styles.group}>
        <Text variant="eyebrow" color="textSecondary">
          Yazı
        </Text>
        <View style={styles.chips}>
          {faces.map((option) => (
            <Chip key={option.value} label={option.label} selected={face === option.value} onPress={() => setFace(option.value)} />
          ))}
        </View>
      </View>

      <Button label="Görsel olarak paylaş" loading={busy} onPress={share} />
      <Button
        variant="secondary"
        label="Akışta paylaş"
        onPress={() => router.replace({ pathname: '/compose', params: { kind: 'quote', bookId: book.id, quoteId: quote.id } })}
      />
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stage: {
    alignItems: 'center',
  },
  card: {
    borderRadius: radii.control,
    padding: 28,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mark: {
    fontFamily: fonts.serifBold,
    fontSize: 80,
    lineHeight: 80,
    opacity: 0.5,
    marginBottom: -24,
  },
  quote: {},
  foot: {
    position: 'absolute',
    left: 28,
    right: 28,
    bottom: 28,
    gap: 4,
  },
  rule: {
    width: 24,
    height: 1.5,
    opacity: 0.7,
    marginBottom: 8,
  },
  title: {
    fontFamily: fonts.serifBold,
    fontSize: 16,
  },
  author: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    opacity: 0.85,
  },
  brand: {
    fontFamily: fonts.hand,
    fontSize: 18,
    opacity: 0.7,
    marginTop: 10,
  },
  group: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
