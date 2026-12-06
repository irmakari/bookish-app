import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import type { Finished } from '@/data/stats';
import { monthNames } from '@/data/readingLog';
import { largerCover } from '@/features/book/BigCover';
import { BookCover } from '@/features/book/BookCover';
import { colors } from '@/theme';
import { t } from '@/i18n';

const NOTCH = 3.2;
const MARGIN = 7;

// The outline of a postage stamp: a rectangle whose four edges are bitten
// by evenly spaced half-circles, as where it was torn from the sheet.
export function outline(width: number, height: number, notch = NOTCH): string {
  const edge = (length: number) => {
    const count = Math.max(3, Math.round(length / (notch * 3.1)));
    const gap = (length - count * notch * 2) / (count + 1);
    return { count, gap };
  };
  const top = edge(width - 1);
  const side = edge(height - 1);
  const bite = (dx: number, dy: number) => `a${notch} ${notch} 0 0 0 ${dx} ${dy}`;
  // Drawn half a point in, so the hairline around it is not cut by the edge.
  let path = 'M0.5 0.5';
  for (let i = 0; i < top.count; i++) path += `h${top.gap}${bite(notch * 2, 0)}`;
  path += `h${top.gap}`;
  for (let i = 0; i < side.count; i++) path += `v${side.gap}${bite(0, notch * 2)}`;
  path += `v${side.gap}`;
  for (let i = 0; i < top.count; i++) path += `h${-top.gap}${bite(-notch * 2, 0)}`;
  path += `h${-top.gap}`;
  for (let i = 0; i < side.count; i++) path += `v${-side.gap}${bite(0, -notch * 2)}`;
  return `${path}Z`;
}

const STAR_ROW = 16;

// A finished book as a stamp in the reader's collection: its cover, and the
// stars it was given along the foot.
export function Stamp({ finish, width }: { finish: Finished; width: number }) {
  const coverWidth = width - MARGIN * 2;
  const day = Number(finish.date.slice(8, 10));
  const month = monthNames[Number(finish.date.slice(5, 7)) - 1].slice(0, 3);
  const stars = finish.rating ? Math.round(finish.rating) : 0;
  const height = Math.round(coverWidth * 1.5) + MARGIN * 2 + (stars ? STAR_ROW : 0);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t().stats.finishedOn(finish.book.title, day, month)}${stars ? `, ${t().common.stars(stars)}` : ''}`}
      // Opened shut, cover up, as a stamp shows it.
      onPress={() => router.push({ pathname: '/book/[id]', params: { id: finish.book.id, closed: '1' } })}
      style={({ pressed }) => [styles.stamp, { width, height }, pressed && styles.pressed]}
    >
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Path d={outline(width, height)} fill={colors.surface} stroke={colors.borderStrong} strokeWidth={1} />
      </Svg>
      <View style={{ margin: MARGIN }}>
        {/* A little larger than a list thumbnail, so the picture is not soft. */}
        <BookCover
          book={finish.book.coverUri ? { ...finish.book, coverUri: largerCover(finish.book.coverUri, 300) } : finish.book}
          width={coverWidth}
        />
      </View>
      {stars ? (
        <View style={styles.foot}>
          <Text style={[styles.stars, { color: colors.textSecondary }]} numberOfLines={1}>
            {'★'.repeat(stars)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // On the web a shadow follows the box, not the perforated edge, so only
  // the phone gets one.
  stamp: Platform.select({
    web: {},
    default: {
      shadowColor: '#1F2422',
      shadowOpacity: 0.12,
      shadowRadius: 5,
      shadowOffset: { width: 0, height: 2 },
    },
  }),
  pressed: {
    opacity: 0.8,
  },
  foot: {
    height: STAR_ROW,
    marginTop: -MARGIN + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stars: {
    fontSize: 8,
    letterSpacing: 0.5,
  },
});
