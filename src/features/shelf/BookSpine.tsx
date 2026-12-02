import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { upperTr } from '@/lib/turkish';
import { type Book, progress } from '@/data/books';
import { openBook, useOpening } from '@/features/book/openBook';
import { tapFeedback } from '@/lib/haptics';
import { colors, fonts } from '@/theme';

import { useDust } from './dustStore';
import { spineWidth } from './layout';

type BookSpineProps = {
  book: Book;
  height: number;
  // Faded back when a filter leaves this book out.
  dimmed?: boolean;
  // Someone else's copy: no dust or ribbon, since those are the reader's own.
  borrowed?: boolean;
  // Whose shelf it stands on, when not the reader's.
  owner?: string;
  // A post-it stuck to the spine, in its colour.
  note?: string;
  // Replaces opening the book, for other uses of a tap.
  onPress?: (book: Book) => void;
  // Taps go to whatever wraps the spine, as while rearranging.
  inert?: boolean;
};

// A book standing on the shelf, seen from its spine. Width follows the page
// count and height the format, so a shelf looks like real books do.
export function BookSpine({
  book,
  height,
  dimmed = false,
  borrowed = false,
  owner,
  note,
  onPress,
  inert = false,
}: BookSpineProps) {
  const width = spineWidth(book);
  const ownDust = useDust(book);
  const dust = borrowed ? 0 : ownDust;
  const read = borrowed ? 0 : progress(book);
  const { titleSize, author, run } = fitSpine(book, width, height);

  const ref = useRef<View>(null);
  // While this book is out, its place on the shelf stands empty.
  const out = useOpening()?.book.id === book.id;

  const open = () => {
    tapFeedback();
    if (onPress) {
      onPress(book);
      return;
    }
    ref.current?.measureInWindow((x, y, measuredWidth, measuredHeight) => {
      openBook(book, { x, y, width: measuredWidth, height: measuredHeight }, owner);
    });
  };

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={`${book.title}, ${book.author}`}
      onPress={open}
      disabled={inert}
      pointerEvents={inert ? 'none' : 'auto'}
      style={({ pressed }) => [
        { width, height },
        styles.wrap,
        dimmed && styles.dimmed,
        out && styles.out,
        // Pulled a little off the shelf while held, like reaching for it.
        pressed && styles.pulled,
      ]}
    >
      <View style={[styles.spine, { backgroundColor: book.spine }]}>
        {book.spineStyle === 'banded' ? (
          <>
            <View style={[styles.band, { top: height * 0.07, height: height * 0.08, backgroundColor: book.ink }]} />
            <View style={[styles.band, { bottom: height * 0.06, height: height * 0.1, backgroundColor: book.ink }]} />
          </>
        ) : null}
        {book.spineStyle === 'classic' ? (
          <>
            <View style={[styles.rule, { top: height * 0.08, borderColor: book.ink }]} />
            <View style={[styles.rule, { top: height * 0.08 + 4, borderColor: book.ink }]} />
            <View style={[styles.rule, { bottom: height * 0.1, borderColor: book.ink }]} />
            <View style={[styles.rule, { bottom: height * 0.1 + 4, borderColor: book.ink }]} />
          </>
        ) : null}

        {/* The title runs down the spine, top to bottom. */}
        <View
          style={[
            styles.titleRow,
            {
              width: run,
              height: width,
              left: (width - run) / 2,
              top: (height - width) / 2,
            },
          ]}
        >
          <Text
            numberOfLines={1}
            style={[
              styles.title,
              {
                color: book.ink,
                fontSize: titleSize,
              },
            ]}
          >
            {book.title}
          </Text>
          {author ? (
            <Text numberOfLines={1} style={[styles.author, { color: book.ink }]}>
              {upperTr(author)}
            </Text>
          ) : null}
        </View>

        {/* Light on the left edge, shade on the right: a rounded spine. */}
        <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
          <Defs>
            <LinearGradient id={`g-${book.id}`} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.22} />
              <Stop offset="0.25" stopColor="#FFFFFF" stopOpacity={0.04} />
              <Stop offset="0.7" stopColor="#000000" stopOpacity={0.04} />
              <Stop offset="1" stopColor="#000000" stopOpacity={0.32} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={width} height={height} fill={`url(#g-${book.id})`} />
        </Svg>

        {dust > 0 ? <Dust bookId={book.id} level={dust} width={width} height={height} /> : null}
      </View>

      {/* A ribbon out of the top of a book in progress: longer the further in. */}
      {note ? <View style={[styles.postit, { backgroundColor: note }]} /> : null}

      {!borrowed && book.status === 'reading' ? (
        <View
          style={[
            styles.ribbon,
            { height: 10 + read * 18, top: -(4 + read * 12), left: width / 2 - 3 },
          ]}
        />
      ) : null}
    </Pressable>
  );
}

// A soft coat on the top edge and specks down the spine.
function Dust({ bookId, level, width, height }: { bookId: string; level: number; width: number; height: number }) {
  const specks = dustSpecks(bookId, level, width, height);

  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height} pointerEvents="none">
      <Defs>
        <LinearGradient id={`d-${bookId}`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.dust} stopOpacity={0.55 * level + 0.2} />
          <Stop offset="1" stopColor={colors.dust} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height * 0.35} fill={`url(#d-${bookId})`} />
      {specks.map((speck, index) => (
        <Circle key={index} cx={speck.x} cy={speck.y} r={speck.r} fill={colors.dust} opacity={0.75} />
      ))}
    </Svg>
  );
}

// Rough advance of one character, as a share of the font size.
const SERIF_ADVANCE = 0.64;
const AUTHOR_ADVANCE = 7.2;

// Sizes the title so the whole of it fits down the spine, as on a real
// book, rather than cutting it short. The author's surname goes at the
// bottom when there is room for both.
function fitSpine(book: Book, width: number, height: number) {
  // On a banded spine the title sits between the bands, not under them.
  const run = height * (book.spineStyle === 'banded' ? 0.64 : 0.78);
  const largest = Math.min(13, width * 0.44);
  const surname = book.author.split(' ').slice(-1)[0];
  const sizeFor = (room: number) => Math.min(largest, room / (book.title.length * SERIF_ADVANCE));
  const withAuthor = sizeFor(run - surname.length * AUTHOR_ADVANCE - 8);
  if (width >= 24 && withAuthor >= 8.5) return { titleSize: withAuthor, author: surname, run };
  return { titleSize: Math.max(7, sizeFor(run)), author: null, run };
}

// Seeded by the book, so the same specks stay put between visits.
function dustSpecks(bookId: string, level: number, width: number, height: number) {
  let seed = [...bookId].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  return Array.from({ length: Math.round(8 + level * 26) }, () => ({
    x: random() * width,
    // Most dust lies near the top, where it settles.
    y: Math.pow(random(), 2.2) * height * 0.7,
    r: 0.4 + random() * 0.9,
  }));
}

const styles = StyleSheet.create({
  wrap: {
    justifyContent: 'flex-end',
  },
  dimmed: {
    opacity: 0.22,
  },
  out: {
    opacity: 0,
  },
  pulled: {
    transform: [{ translateY: -10 }],
  },
  spine: {
    flex: 1,
    borderTopLeftRadius: 2.5,
    borderTopRightRadius: 2.5,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
    overflow: 'hidden',
  },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    opacity: 0.92,
  },
  rule: {
    position: 'absolute',
    left: 2,
    right: 2,
    borderTopWidth: 1,
    opacity: 0.85,
  },
  titleRow: {
    position: 'absolute',
    zIndex: 1,
    transform: [{ rotate: '90deg' }],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  title: {
    flexShrink: 1,
    fontFamily: fonts.serif,
    letterSpacing: 0.2,
  },
  author: {
    fontFamily: fonts.sansStrong,
    fontSize: 7,
    letterSpacing: 0.6,
    opacity: 0.85,
  },
  // A small yellow square stuck across the spine near the top.
  postit: {
    position: 'absolute',
    top: 14,
    left: -3,
    right: -3,
    height: 16,
    backgroundColor: '#F7DC7C',
    transform: [{ rotate: '-6deg' }],
    shadowColor: '#000000',
    shadowOpacity: 0.3,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  ribbon: {
    position: 'absolute',
    width: 6,
    backgroundColor: '#B8322F',
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
    overflow: 'hidden',
  },
});
