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
import { avatarFor } from '@/features/avatar/avatar';
import { BookCover } from '@/features/book/BookCover';
import { SEATS_BY_NEARNESS, seatFits } from '@/features/club/cafeScene';
import { CafeRoom, type RoomReader } from '@/features/club/CafeRoom';
import { Bookcase } from '@/features/shelf/Bookcase';
import { BookSpine } from '@/features/shelf/BookSpine';
import type { ShelfEntry } from '@/features/shelf/layout';
import { spineWidth } from '@/features/shelf/layout';
import { Stamp } from '@/features/stats/Stamp';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { paintingFor } from '@/features/year/paintings';
import { t } from '@/i18n';
import { colors, radii, spacing, themed } from '@/theme';

// The pictures of the welcome story. Still on purpose: the story moves from
// page to page, so the pages themselves stay calm. They are the app's own
// pieces drawn once, with sample content in place of a new account's empty
// one, so they always look like the app does.

const STAMP = 92;

const sample = (ids: string[]) => ids.map((id) => books.find((book) => book.id === id)).filter(Boolean) as Book[];

// A neat two-shelf bookcase, the real one, lit: three classics, the evil eye
// hanging, the tabby and a candle on top; the white cat lying by the Starry
// Night, two books and the trailing ivy below. Sized to the narrowest phone, so it
// stays two shelves. Only to look at.
const STORY_SHELF: ShelfEntry[] = [
  'suc-ve-ceza',
  'kurk-mantolu-madonna',
  'tutunamayanlar',
  { decor: 'nazar' },
  { decor: 'tabby' },
  { decor: 'candle' },
  { break: true },
  { decor: 'cat' },
  { painting: 'starry-night' },
  'kucuk-prens',
  'donusum',
  { decor: 'ivy' },
];
const ignore = () => {};

// In edit mode the shelf is drawn as the reader's own, which is what shows
// the remove buttons; it still takes no touches.
function StoryBookcase({ editing = false }: { editing?: boolean }) {
  return (
    <Animated.View entering={FadeIn.delay(80).duration(700)} pointerEvents="none" style={styles.bookcase}>
      {editing ? (
        <Bookcase entries={STORY_SHELF} lit editing onArrange={ignore} onRemove={ignore} />
      ) : (
        <Bookcase entries={STORY_SHELF} lit borrowed />
      )}
    </Animated.View>
  );
}

export function ShelfScene() {
  return <StoryBookcase />;
}

// The same bookcase in edit mode, every ornament with its remove button.
export function DecorScene() {
  return <StoryBookcase editing />;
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
          {t().story.paintingDays(painted, DAYS)}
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
          <PostHead name="Irmak" what={t().story.finishedABook} />
          <View style={styles.postBook}>
            <BookCover book={review} width={36} />
            <View style={styles.postText}>
              <Text variant="bookTitleSmall" numberOfLines={1}>
                {review.title}
              </Text>
              <StarRating value={5} size={12} />
            </View>
          </View>
          <Text variant="small">{t().story.review}</Text>
        </Card>
      </Animated.View>

      <Animated.View entering={appear(1)}>
        <Card style={styles.post}>
          <PostHead name="Eren" what={t().story.wroteFromBook} />
          <View style={styles.postBook}>
            <BookCover book={note} width={36} />
            <View style={styles.postText}>
              <Text variant="small" color="textSecondary">
                {note.title} · {t().common.pageOf(312, 724)}
              </Text>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${(312 / 724) * 100}%` }]} />
              </View>
            </View>
          </View>
          <Text variant="small">{t().story.note}</Text>
        </Card>
      </Animated.View>

      <Animated.View entering={appear(2)}>
        <View style={[styles.quote, { backgroundColor: quote.spine }]}>
          <Text variant="quote" style={{ color: quote.ink }}>
            {t().story.quote}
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
    { name: t().story.you, page: 96 },
    { name: 'Eren', page: 214 },
  ];
  return (
    <Card style={styles.clubCard}>
      <Text variant="eyebrow" color="textSecondary">
        {t().story.readingNow(320)}
      </Text>
      {members.map((member) => (
        <View key={member.name} style={styles.member}>
          <Avatar name={member.name} size={30} />
          <View style={styles.memberBody}>
            <View style={styles.memberHead}>
              <Text variant="label">{member.name}</Text>
              <Text variant="hand" color="textSecondary">
                {t().common.page(member.page)}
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
          {t().story.aheadOfYou('Eren', 214)}
        </Text>
      </View>
    </Card>
  );
}

// A month's page race between three friends, the reader second and close
// behind: rows come in one after another, bars measured against the lead.
export function ChallengeScene() {
  const rows = [
    { name: 'Ece', pages: 412 },
    { name: t().story.you, pages: 374 },
    { name: 'Kerem', pages: 251 },
  ];
  const lead = rows[0].pages;
  const appear = (order: number) => FadeIn.delay(150 + order * 350).duration(450);
  return (
    <Card style={styles.clubCard}>
      <View style={styles.challengeHead}>
        <Text variant="eyebrow" color="textSecondary">
          {t().story.challengeEyebrow(9)}
        </Text>
        <Text variant="subheading">{t().story.challengeTitle}</Text>
      </View>
      {rows.map((row, order) => (
        <Animated.View key={row.name} entering={appear(order)} style={styles.member}>
          <Avatar name={row.name} size={30} />
          <View style={styles.memberBody}>
            <View style={styles.memberHead}>
              <View style={styles.person}>
                <Text variant="label">{row.name}</Text>
                {order === 0 ? <Icon name="star" size={12} color="accent" filled /> : null}
              </View>
              <Text variant="hand" color="textSecondary">
                {t().story.challengePages(row.pages)}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${(row.pages / lead) * 100}%` }]} />
            </View>
          </View>
        </Animated.View>
      ))}
      <Animated.View entering={appear(rows.length)} style={styles.sealed}>
        <Text variant="small" color="textSecondary">
          {t().story.challengeGap('Ece', rows[0].pages - rows[1].pages)}
        </Text>
      </Animated.View>
    </Card>
  );
}

// The club's café itself, the same room the app opens, with a few sample
// readers at its tables. Only to look at: it takes no touches, so a tap
// still turns the page.
const ROOM_READERS: RoomReader[] = (() => {
  const people = [
    { name: 'Ada', body: 'woman' as const },
    { name: 'Kerem', body: 'man' as const },
    { name: 'Defne', body: 'woman' as const },
    { name: 'Mert', body: 'man' as const },
  ];
  const seats = SEATS_BY_NEARNESS.filter((seat) => seatFits(seat, 'man')).filter((_, index) => index % 2 === 0);
  return people.map((person, index) => ({
    id: `story-${person.name}`,
    seatId: seats[index].id,
    avatar: avatarFor(person.name, person.body),
    name: person.name,
    status: index === 3 ? 'break' : 'reading',
    mine: false,
  }));
})();
// Between the readers, a little above their feet.
const ROOM_FOCUS = (() => {
  const seats = ROOM_READERS.map((reader) => SEATS_BY_NEARNESS.find((seat) => seat.id === reader.seatId)!);
  const x = seats.reduce((sum, seat) => sum + seat.x, 0) / seats.length;
  const y = seats.reduce((sum, seat) => sum + seat.y, 0) / seats.length;
  return { x, y: y - 60, key: 0 };
})();
export function ReadingRoomScene() {
  return (
    <View pointerEvents="none" style={styles.room}>
      <CafeRoom readers={ROOM_READERS} closer={1.8} focus={ROOM_FOCUS} onPressReader={ignore} onPressSeat={ignore} />
      <View style={styles.roomPill}>
        <View style={styles.liveDot} />
        <Text variant="label" style={styles.roomPillText}>
          {t().story.roomReading(ROOM_READERS.length)}
        </Text>
      </View>
    </View>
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
  bookcase: {
    width: '100%',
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
  challengeHead: {
    gap: spacing.xs,
  },
  room: {
    width: '100%',
    aspectRatio: 0.95,
    borderRadius: radii.control,
    overflow: 'hidden',
  },
  roomPill: {
    position: 'absolute',
    top: spacing.md,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(20, 14, 10, 0.72)',
  },
  roomPillText: {
    color: '#F4EBDD',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#7AB070',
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
