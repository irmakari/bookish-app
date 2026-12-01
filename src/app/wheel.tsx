import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { BackButton, Button, Card, PageHeader, Screen, showToast, Text } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { myBooks, setStatus, useLibrary } from '@/features/library/libraryStore';
import { removeFromWishlist, useWishlist } from '@/features/wishlist/wishlistStore';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { colors, fonts, spacing, themed } from '@/theme';

// More slices than this and the titles no longer fit.
const MAX_SLICES = 10;
const TURNS = 5;

// The books the reader cannot choose between: their wish list and what is
// waiting on the shelf to be read.
function candidates(wishlist: string[]): Book[] {
  const wished = wishlist.map((id) => bookById(id)).filter((book): book is Book => !!book && book.status === 'none');
  const waiting = myBooks().filter((book) => book.status === 'tbr');
  const all = [...wished, ...waiting.filter((book) => !wished.some((wish) => wish.id === book.id))];
  // A random handful when there are too many to fit.
  return [...all].sort(() => Math.random() - 0.5).slice(0, MAX_SLICES);
}

function slicePath(index: number, count: number, radius: number): string {
  const from = (index / count) * 2 * Math.PI - Math.PI / 2;
  const to = ((index + 1) / count) * 2 * Math.PI - Math.PI / 2;
  const x1 = radius + radius * Math.cos(from);
  const y1 = radius + radius * Math.sin(from);
  const x2 = radius + radius * Math.cos(to);
  const y2 = radius + radius * Math.sin(to);
  const large = to - from > Math.PI ? 1 : 0;
  return `M${radius} ${radius} L${x1} ${y1} A${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`;
}

const short = (title: string) => (title.length > 16 ? `${title.slice(0, 15).trim()}…` : title);

// A wheel of the books the reader is torn between. Spin it, and read what
// it lands on.
export default function WheelScreen() {
  useLibrary();
  const wishlist = useWishlist();
  const screen = useWindowDimensions();
  // Fixed for the visit, so the wheel does not reshuffle under the reader.
  const [books, setBooks] = useState<Book[]>(() => candidates(wishlist));
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<Book | null>(null);
  const rotation = useSharedValue(0);
  const size = Math.min(screen.width - spacing.screen * 2, 340);
  const radius = size / 2;
  const count = books.length;

  const wheel = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));

  const slices = useMemo(
    () =>
      books.map((book, index) => {
        const middle = ((index + 0.5) / count) * 360;
        return { book, index, middle };
      }),
    [books, count],
  );

  const spin = () => {
    if (spinning || count < 2) return;
    tapFeedback();
    setWinner(null);
    setSpinning(true);
    const chosen = Math.floor(Math.random() * count);
    // Land with the chosen slice's middle under the pointer at the top,
    // a little off centre so it does not look rigged.
    const wobble = (Math.random() - 0.5) * (360 / count) * 0.6;
    const landing = 360 - ((chosen + 0.5) / count) * 360 + wobble;
    const current = rotation.value % 360;
    const target = rotation.value - current + TURNS * 360 + landing;
    const done = () => {
      successFeedback();
      setSpinning(false);
      setWinner(books[chosen]);
    };
    rotation.value = withTiming(target, { duration: 4200, easing: Easing.out(Easing.cubic) }, (finished) => {
      if (finished) scheduleOnRN(done);
    });
  };

  const start = (book: Book) => {
    setStatus(book.id, 'reading');
    removeFromWishlist(book.id);
    showToast('İyi okumalar');
    router.replace({ pathname: '/book/[id]', params: { id: book.id } });
  };

  if (count < 2) {
    return (
      <Screen contentStyle={styles.content}>
        <BackButton />
        <PageHeader
          style={styles.header}
          eyebrow="Kararsızlar için"
          title="Çark için en az iki kitap lazım"
          subtitle="Kitap sayfalarında kalbe dokunarak istek listene ekle ya da rafına okuyacağın kitaplar koy. Çark ikisinden birden döner."
        />
        <Button label="Kitap keşfet" onPress={() => router.replace('/feed')} />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow="Kararsızlar için"
        title="Sıradaki kitabını çark seçsin"
        subtitle={`İstek listen ve okuyacakların arasından ${count} kitap.`}
      />

      <View style={[styles.stage, { height: size + 24 }]}>
        {/* The pointer, fixed at the top while the wheel turns under it. */}
        <View style={styles.pointer} />
        <Animated.View style={[{ width: size, height: size, marginTop: 14 }, wheel]}>
          <Svg width={size} height={size}>
            {slices.map(({ book, index, middle }) => (
              <G key={book.id}>
                <Path d={slicePath(index, count, radius)} fill={book.spine} stroke={colors.background} strokeWidth={2} />
                <SvgText
                  x={radius}
                  y={radius - radius * 0.58}
                  fill={book.ink}
                  fontSize={count > 7 ? 10 : 12}
                  fontFamily={fonts.sansStrong}
                  textAnchor="middle"
                  // Along the slice, turned over on the left half so it never reads upside down.
                  transform={`rotate(${middle} ${radius} ${radius}) rotate(${middle > 180 ? 90 : -90} ${radius} ${radius - radius * 0.58})`}
                >
                  {short(book.title)}
                </SvgText>
              </G>
            ))}
          </Svg>
          <View style={[styles.hub, { left: radius - 22, top: radius - 22 }]} />
        </Animated.View>
      </View>

      <Button label={spinning ? 'Dönüyor…' : winner ? 'Tekrar çevir' : 'Çevir'} onPress={spin} disabled={spinning} />

      {winner ? (
        <Card style={styles.result}>
          <BookCover book={winner} width={72} />
          <View style={styles.resultText}>
            <Text variant="eyebrow" color="textSecondary">
              Çark bunu seçti
            </Text>
            <Text variant="bookTitleSmall" numberOfLines={2}>
              {winner.title}
            </Text>
            <Text variant="small" color="textSecondary" numberOfLines={1}>
              {winner.author}
            </Text>
            <View style={styles.resultActions}>
              <Button label="Okumaya başla" onPress={() => start(winner)} style={styles.flex} />
            </View>
          </View>
        </Card>
      ) : null}

      {winner ? (
        <Button
          variant="quiet"
          label="Başka kitaplarla karıştır"
          onPress={() => {
            setWinner(null);
            setBooks(candidates(wishlist));
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  stage: {
    alignItems: 'center',
  },
  pointer: {
    position: 'absolute',
    top: 0,
    zIndex: 2,
    width: 0,
    height: 0,
    borderLeftWidth: 12,
    borderRightWidth: 12,
    borderTopWidth: 24,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: colors.text,
  },
  hub: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: colors.background,
    backgroundColor: colors.text,
  },
  result: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  resultText: {
    flex: 1,
    gap: 2,
  },
  resultActions: {
    flexDirection: 'row',
    marginTop: spacing.md,
  },
  flex: {
    flex: 1,
  },
}));
