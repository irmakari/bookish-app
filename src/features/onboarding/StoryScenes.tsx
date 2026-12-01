import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { Avatar, Card, Icon, StarRating, Text } from '@/components/ui';
import { type Book, books } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { BookSpine } from '@/features/shelf/BookSpine';
import { spineWidth } from '@/features/shelf/layout';
import { Stamp } from '@/features/stats/Stamp';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { paintingFor } from '@/features/year/paintings';
import { colors, radii, spacing, themed } from '@/theme';

// The pictures of the welcome story. Still on purpose: the story moves from
// page to page, so the pages themselves stay calm. Where the app already
// looks its best (the shelf) they are screenshots of it; elsewhere they are
// the app's own pieces drawn once, with sample content in place of a new
// account's empty one.

const shelfShot = require('../../../assets/onboarding/shelf.jpg');
const decorShot = require('../../../assets/onboarding/decor.jpg');

const STAMP = 92;

const sample = (ids: string[]) => ids.map((id) => books.find((book) => book.id === id)).filter(Boolean) as Book[];

// A cut of a real screen, in a soft frame like a phone's. It fades in from
// nothing as its page opens, in place, and then holds still.
function Screenshot({ source, ratio }: { source: number; ratio: number }) {
  return (
    <Animated.View entering={FadeIn.delay(80).duration(700)} style={styles.shot}>
      <Image source={source} style={{ width: '100%', aspectRatio: ratio }} contentFit="cover" />
    </Animated.View>
  );
}

export function ShelfScene() {
  return <Screenshot source={shelfShot} ratio={737 / 1000} />;
}

export function DecorScene() {
  return <Screenshot source={decorShot} ratio={842 / 1000} />;
}

// The Starry Night painting itself in, a day's piece at a time, then
// holding finished for the rest of the page.
const DAYS = 31;
const PIECE_MS = 65;

export function PaintingScene() {
  const painting = paintingFor(0);
  const [painted, setPainted] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setPainted((count) => {
        if (count >= DAYS) clearInterval(timer);
        return Math.min(DAYS, count + 1);
      });
    }, PIECE_MS);
    return () => clearInterval(timer);
  }, []);
  return (
    <View style={styles.center}>
      <PaintingCanvas painting={painting} days={DAYS} painted={painted} width={230} small label={painting.title} />
      <View style={styles.pill}>
        <Text variant="label">
          {painted} / {DAYS} gün{painted === DAYS ? ' · tamamlandı' : ''}
        </Text>
      </View>
    </View>
  );
}

// The three kinds of post in the feed: a review, a note from mid-book and a
// quote, appearing one after another.
export function FeedScene() {
  const [review, note, quote] = sample(['kurk-mantolu-madonna', 'tutunamayanlar', 'kucuk-prens']);
  const appear = (order: number) => FadeIn.delay(150 + order * 450).duration(450);
  return (
    <View style={styles.feed}>
      <Animated.View entering={appear(0)}>
        <Card style={styles.post}>
          <PostHead name="Irmak" what="bir kitabı bitirdi" />
          <View style={styles.postBook}>
            <BookCover book={review} width={36} />
            <View style={styles.postText}>
              <Text variant="bookTitleSmall" numberOfLines={1}>
                {review.title}
              </Text>
              <StarRating value={5} size={12} />
            </View>
          </View>
          <Text variant="small">Raif Efendi’yi uzun süre unutamayacağım.</Text>
        </Card>
      </Animated.View>

      <Animated.View entering={appear(1)}>
        <Card style={styles.post}>
          <PostHead name="Eren" what="okuduğu kitaptan yazdı" />
          <View style={styles.postBook}>
            <BookCover book={note} width={36} />
            <View style={styles.postText}>
              <Text variant="small" color="textSecondary">
                {note.title} · s. 312 / 724
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(312 / 724) * 100}%` }]} />
              </View>
            </View>
          </View>
          <Text variant="small">Turgut’un mektubuna geldim, biraz durmam lazım.</Text>
        </Card>
      </Animated.View>

      <Animated.View entering={appear(2)}>
        <View style={[styles.quote, { backgroundColor: quote.spine }]}>
          <Text variant="quote" style={{ color: quote.ink }}>
            “İnsan ancak yüreğiyle baktığında doğruyu görebilir.”
          </Text>
          <Text variant="label" style={{ color: quote.ink, opacity: 0.85 }}>
            Ece · {quote.title}
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

function PostHead({ name, what }: { name: string; what: string }) {
  return (
    <View style={styles.person}>
      <Avatar name={name} size={24} />
      <Text variant="label">
        {name} <Text variant="label" color="textSecondary">{what}</Text>
      </Text>
    </View>
  );
}

// Two readers in the same book, and a line from further on kept sealed.
export function ClubScene() {
  const members = [
    { name: 'Sen', page: 96 },
    { name: 'Eren', page: 214 },
  ];
  return (
    <Card style={styles.clubCard}>
      <Text variant="eyebrow" color="textSecondary">
        Şu an okuyoruz · 320 sayfa
      </Text>
      {members.map((member) => (
        <View key={member.name} style={styles.member}>
          <Avatar name={member.name} size={30} />
          <View style={styles.memberBody}>
            <View style={styles.memberHead}>
              <Text variant="label">{member.name}</Text>
              <Text variant="hand" color="textSecondary">
                s. {member.page}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(member.page / 320) * 100}%` }]} />
            </View>
          </View>
        </View>
      ))}
      <View style={styles.sealed}>
        <Icon name="lock" size={14} color="textMuted" />
        <Text variant="small" color="textSecondary">
          Eren · s. 214 · senden ileride
        </Text>
      </View>
    </Card>
  );
}

// A sheet of nine stamps, appearing one after another. The one bit of
// movement in the story: a collection filling up.
export function StampScene() {
  const finished = sample([
    'kurk-mantolu-madonna',
    'kucuk-prens',
    'sefiller',
    'tutunamayanlar',
    'kar',
    'suc-ve-ceza',
    'semaver',
    'huzur',
    'ask',
  ]).map((book, index) => ({
    book,
    date: `2026-${String(index + 1).padStart(2, '0')}-1${index}`,
    rating: 5 - (index % 3),
  }));
  return (
    <View style={styles.stamps} pointerEvents="none">
      {finished.map((finish, index) => (
        <Animated.View key={finish.book.id} entering={ZoomIn.delay(150 + index * 160).duration(260)}>
          <Stamp finish={finish} width={STAMP} />
        </Animated.View>
      ))}
    </View>
  );
}

// The last page: the first book goes onto the shelf, as a book does when it
// is closed in the app. The cover starts in front of the shelf, over its
// gap, turns edge-on where it is and stands there as its spine. No room is
// kept above the shelf, so nothing is left empty once it has landed.
const COVER_W = 110;
const COVER_H = 165;
const SPINE_H = 130;

export function ShelveScene() {
  const book = books.find((item) => item.id === 'kucuk-prens') as Book;
  const [left, right] = [sample(['kar', 'tutunamayanlar']), sample(['huzur', 'semaver'])];
  const root = useRef<View>(null);
  const slot = useRef<View>(null);
  const width = useSharedValue(0);
  const target = useSharedValue({ x: 0, y: 0 });
  const t = useSharedValue(0);

  const measure = () => {
    if (!root.current || !slot.current) return;
    slot.current.measureLayout(root.current, (x, y, w, h) => {
      target.set({ x: x + w / 2, y: y + h / 2 });
      t.set(0);
      t.set(withDelay(900, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.cubic) })));
    });
  };

  // First half: the cover travels to the gap, turning edge-on and shrinking
  // to the spine's height. Second half: the spine turns face-on in the gap.
  const cover = useAnimatedStyle(() => {
    const p = interpolate(t.value, [0, 0.55], [0, 1], 'clamp');
    const dx = target.value.x - width.value / 2;
    const dy = target.value.y - COVER_H / 2;
    return {
      opacity: t.value < 0.55 ? 1 : 0,
      transform: [
        { translateX: dx * p },
        { translateY: dy * p },
        { perspective: 800 },
        { rotateY: `${90 * p}deg` },
        { scale: 1 - (1 - SPINE_H / COVER_H) * p },
      ],
    };
  });
  const spine = useAnimatedStyle(() => {
    const q = interpolate(t.value, [0.55, 1], [0, 1], 'clamp');
    return {
      opacity: t.value < 0.55 ? 0 : 1,
      transform: [{ perspective: 800 }, { rotateY: `${-90 * (1 - q)}deg` }],
    };
  });

  return (
    <View
      ref={root}
      style={styles.shelve}
      onLayout={(event) => {
        width.set(event.nativeEvent.layout.width);
        measure();
      }}
    >
      <Animated.View style={[styles.shelveCover, { left: '50%', marginLeft: -COVER_W / 2 }, cover]}>
        <BookCover book={book} width={COVER_W} />
      </Animated.View>
      <View style={styles.miniCase}>
        <View style={styles.miniRow}>
          {left.map((item) => (
            <BookSpine key={item.id} book={item} height={SPINE_H} borrowed inert />
          ))}
          <View ref={slot} style={{ width: spineWidth(book), height: SPINE_H }}>
            <Animated.View style={spine}>
              <BookSpine book={book} height={SPINE_H} borrowed inert />
            </Animated.View>
          </View>
          {right.map((item) => (
            <BookSpine key={item.id} book={item} height={SPINE_H} borrowed inert />
          ))}
        </View>
        <View style={styles.plank} />
      </View>
    </View>
  );
}

const styles = themed(() => ({
  feed: {
    gap: spacing.md,
  },
  post: {
    gap: spacing.sm,
    padding: spacing.lg,
  },
  postBook: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  postText: {
    flex: 1,
    gap: spacing.xs,
  },
  quote: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.control,
  },
  shelve: {
    justifyContent: 'center',
  },
  shelveCover: {
    position: 'absolute',
    top: 0,
    zIndex: 1,
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  miniCase: {
    alignSelf: 'center',
    paddingTop: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.control,
    backgroundColor: colors.caseBack,
    borderWidth: 6,
    borderColor: colors.caseFrame,
    overflow: 'hidden',
  },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  plank: {
    height: 12,
    marginHorizontal: -spacing.xl,
    backgroundColor: colors.caseShelf,
  },
  shot: {
    alignSelf: 'center',
    width: '86%',
    borderRadius: radii.frame,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    overflow: 'hidden',
    shadowColor: colors.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  center: {
    alignItems: 'center',
    gap: spacing.lg,
  },
  pill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  clubCard: {
    gap: spacing.lg,
  },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  memberBody: {
    flex: 1,
    gap: spacing.xs,
  },
  memberHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  track: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  sealed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  stamps: {
    alignSelf: 'center',
    width: STAMP * 3 + spacing.md * 2,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
}));
