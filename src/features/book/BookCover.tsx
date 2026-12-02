import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { upperTr } from '@/lib/turkish';
import type { Book } from '@/data/books';
import { fonts } from '@/theme';

// A stand-in front cover drawn from the book's own colours, until real
// cover images come from the catalogue or the reader's camera.
export function BookCover({ book, width }: { book: Book; width: number }) {
  const height = Math.round(width * 1.5);
  // Small enough that the longest word fits on one line, never split.
  const longest = Math.max(...book.title.split(' ').map((word) => word.length));
  const titleSize = Math.max(4.5, Math.min(Math.round(width * 0.13), (width * 0.78) / (longest * 0.7)));

  // The reader's own photo of their copy, when there is one.
  if (book.coverUri) {
    return (
      <View style={[styles.cover, { width, height, backgroundColor: book.spine }]}>
        <Image source={{ uri: book.coverUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      </View>
    );
  }

  return (
    <View style={[styles.cover, { width, height, backgroundColor: book.spine }]}>
      {book.spineStyle !== 'plain' ? (
        <View style={[styles.band, { top: height * 0.1, backgroundColor: book.ink }]} />
      ) : null}
      <View style={[styles.body, { padding: width * 0.1 }]}>
        <Text
          numberOfLines={4}
          style={[styles.title, { color: book.ink, fontSize: titleSize, lineHeight: titleSize * 1.15 }]}
        >
          {book.title}
        </Text>
        <Text numberOfLines={1} style={[styles.author, { color: book.ink, fontSize: Math.max(7, titleSize * 0.5) }]}>
          {upperTr(book.author)}
        </Text>
      </View>
      {/* The hinge: a darker strip and a crease near the left edge. */}
      <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
        <Defs>
          <LinearGradient id={`c-${book.id}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#000000" stopOpacity={0.28} />
            <Stop offset="0.06" stopColor="#FFFFFF" stopOpacity={0.12} />
            <Stop offset="0.09" stopColor="#000000" stopOpacity={0.08} />
            <Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={0.04} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0.06} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill={`url(#c-${book.id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
    borderTopLeftRadius: 2,
    borderBottomLeftRadius: 2,
    overflow: 'hidden',
  },
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    opacity: 0.8,
  },
  body: {
    flex: 1,
    justifyContent: 'space-between',
    paddingTop: '28%',
  },
  title: {
    fontFamily: fonts.serifBold,
    letterSpacing: -0.2,
  },
  author: {
    fontFamily: fonts.sansStrong,
    letterSpacing: 0.8,
    opacity: 0.9,
  },
});
