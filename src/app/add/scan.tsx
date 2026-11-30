import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Button, IconButton, Sheet, showToast, Text, TextField } from '@/components/ui';
import { type Book, catalogue } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { useLibrary } from '@/features/library/libraryStore';
import { StatusSheet } from '@/features/library/StatusSheet';
import { successFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

// Stand-in ISBNs for the mock catalogue: 978 + a number from the book's id.
function isbnOf(book: Book): string {
  let hash = 0;
  for (const char of book.id) hash = (hash * 31 + char.charCodeAt(0)) % 1000000000;
  const body = `978${String(hash).padStart(9, '0')}`;
  const sum = [...body].reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0);
  return body + ((10 - (sum % 10)) % 10);
}

function validIsbn(value: string): boolean {
  if (!/^\d{13}$/.test(value)) return false;
  const sum = [...value.slice(0, 12)].reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(value[12]);
}

// The scanner. The camera itself comes with the device build; here the
// frame, the guidance and everything after a code is read are real.
export default function ScanScreen() {
  const library = useLibrary();
  const [found, setFound] = useState<Book | null>(null);
  const [adding, setAdding] = useState<Book | null>(null);
  const [typing, setTyping] = useState(false);
  const [isbn, setIsbn] = useState('');
  const sweep = useSharedValue(0);

  useEffect(() => {
    sweep.set(withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [sweep]);

  const line = useAnimatedStyle(() => ({ transform: [{ translateY: sweep.value * 150 }] }));

  const read = (book: Book) => {
    successFeedback();
    setTyping(false);
    setFound(book);
  };

  // A pretend read, for trying the flow where there is no camera.
  const demo = () => {
    const pool = catalogue.filter((book) => !library.entries[book.id]);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? catalogue[0];
    read(pick);
  };

  const lookUp = () => {
    if (!validIsbn(isbn)) {
      showToast('Bu geçerli bir ISBN değil. 13 haneyi kontrol et');
      return;
    }
    const book = catalogue.find((entry) => isbnOf(entry) === isbn);
    if (book) read(book);
    else {
      setTyping(false);
      showToast('Bu ISBN katalogda yok. Elle ekleyebilirsin');
      router.replace('/add/manual');
    }
  };

  const owned = found ? !!library.entries[found.id] : false;

  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <IconButton icon="close" label="Kapat" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </View>
      <View style={styles.center}>
        <Text variant="heading" color="textOnAccent" align="center" style={styles.light}>
          Barkodu çerçeveye getir
        </Text>
        <View style={styles.frame}>
          <View style={[styles.corner, styles.tl]} />
          <View style={[styles.corner, styles.tr]} />
          <View style={[styles.corner, styles.bl]} />
          <View style={[styles.corner, styles.br]} />
          <Animated.View style={[styles.line, line]} />
        </View>
        <Text variant="small" align="center" style={styles.dim}>
          Arka kapaktaki ISBN barkodu. Işık az ise telefonu biraz uzaklaştır.
        </Text>
      </View>
      <View style={styles.bottom}>
        <Button variant="hero" label="Barkodu okut (deneme)" onPress={demo} />
        <Button variant="quiet" label="ISBN'i elle yaz" onPress={() => setTyping(true)} style={styles.quiet} />
      </View>

      <Sheet visible={typing} onClose={() => setTyping(false)} title="ISBN yaz" subtitle="Barkodun altındaki 13 hane">
        <TextField
          value={isbn}
          onChangeText={(text) => setIsbn(text.replace(/[^0-9]/g, '').slice(0, 13))}
          keyboardType="number-pad"
          placeholder="978…"
          hint={isbn.length === 13 && !validIsbn(isbn) ? 'Son hane tutmuyor, tekrar kontrol et' : `${isbn.length}/13`}
          error={isbn.length === 13 && !validIsbn(isbn)}
          autoFocus
        />
        <Button label="Bul" disabled={isbn.length !== 13} onPress={lookUp} />
        <Text variant="caption" color="textMuted">
          Denemek için: {isbnOf(catalogue[catalogue.length - 3])}
        </Text>
      </Sheet>

      <Sheet visible={!!found} onClose={() => setFound(null)} title="Bulundu">
        {found ? (
          <View style={styles.result}>
            <BookCover book={found} width={72} />
            <View style={styles.resultText}>
              <Text variant="bookTitleSmall">{found.title}</Text>
              <Text variant="small" color="textSecondary">
                {found.author} · {found.pages} sayfa
              </Text>
              <Text variant="caption" color="textMuted">
                ISBN {isbnOf(found)}
              </Text>
            </View>
          </View>
        ) : null}
        {owned ? (
          <Button
            label="Zaten rafında · Kitabı aç"
            onPress={() => found && router.replace({ pathname: '/book/[id]', params: { id: found.id } })}
          />
        ) : (
          <Button
            label="Rafıma ekle"
            onPress={() => {
              setAdding(found);
              setFound(null);
            }}
          />
        )}
        <Button variant="quiet" label="Başka bir kitap tara" onPress={() => setFound(null)} />
      </Sheet>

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

const CORNER = 28;

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: '#14100D',
    paddingHorizontal: spacing.screen,
  },
  top: {
    paddingTop: 60,
    alignItems: 'flex-start',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  light: {
    color: '#F1E7DA',
  },
  dim: {
    color: '#B9A089',
    maxWidth: 280,
  },
  frame: {
    width: 280,
    height: 170,
  },
  corner: {
    position: 'absolute',
    width: CORNER,
    height: CORNER,
    borderColor: '#F1E7DA',
  },
  tl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  tr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  bl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 },
  br: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 },
  line: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 10,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#D8B58E',
  },
  bottom: {
    gap: spacing.sm,
    paddingBottom: 48,
  },
  quiet: {
    opacity: 0.9,
  },
  result: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'center',
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  resultText: {
    flex: 1,
    gap: 4,
  },
}));
