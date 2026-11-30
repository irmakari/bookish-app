import { useState } from 'react';
import { StyleSheet, Text as RNText, View } from 'react-native';
import Svg, { Circle, Path, Polyline } from 'react-native-svg';

import { Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { shortDate } from '@/data/readingLog';
import { BookCover } from '@/features/book/BookCover';
import { fonts, radii } from '@/theme';

type PolaroidBoardProps = {
  finished: { date: string; book: Book }[];
};

const KRAFT = '#C8A27A';
const TILTS = [-6, 5, -3, 7, -5, 4];

// The month's finished books pinned to a cork-and-kraft board, in order,
// joined by a red thread from one to the next.
export function PolaroidBoard({ finished }: PolaroidBoardProps) {
  const [width, setWidth] = useState(0);
  const photo = width * 0.4;
  const coverWidth = photo - 16;
  const photoHeight = coverWidth * 1.5 + 8 + 34;
  const step = photoHeight * 0.66;

  // Nothing is placed until the board has been measured.
  const slots = (width > 0 ? finished : []).map((entry, index) => {
    const x = index % 2 === 0 ? width * 0.07 : width * 0.53;
    const y = 28 + index * step;
    return { ...entry, x, y, tilt: TILTS[index % TILTS.length], pin: { x: x + photo / 2, y: y + 6 } };
  });
  const height = finished.length ? 28 + (finished.length - 1) * step + photoHeight + 36 : 220;

  return (
    <View style={[styles.board, { height }]} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <Grain width={width} height={height} />
      {width > 0 && finished.length === 0 ? (
        <View style={styles.empty}>
          <RNText style={styles.emptyHand}>Bu ay henüz bitirilen kitap yok</RNText>
          <Text variant="small" style={styles.emptyNote}>
            Bitirdiğin her kitap buraya bir polaroid olarak iğnelenir.
          </Text>
        </View>
      ) : null}
      {slots.map((slot, index) => (
        <View
          key={slot.book.id}
          style={[
            styles.photo,
            {
              left: slot.x,
              top: slot.y,
              width: photo,
              transform: [{ rotate: `${slot.tilt}deg` }],
            },
          ]}
        >
          <BookCover book={slot.book} width={coverWidth} />
          <RNText style={styles.date}>{shortDate(slot.date)}</RNText>
          {index === 0 ? <View style={styles.tape} /> : null}
        </View>
      ))}
      {slots.length > 1 ? (
        <Svg style={StyleSheet.absoluteFill} width={width} height={height} pointerEvents="none">
          <Polyline
            points={slots.map((slot) => `${slot.pin.x},${slot.pin.y}`).join(' ')}
            stroke="#00000033"
            strokeWidth={3}
            fill="none"
            transform="translate(1.5, 2.5)"
          />
          <Polyline
            points={slots.map((slot) => `${slot.pin.x},${slot.pin.y}`).join(' ')}
            stroke="#B3261E"
            strokeWidth={2.4}
            fill="none"
            strokeLinejoin="round"
          />
        </Svg>
      ) : null}
      <Svg style={StyleSheet.absoluteFill} width={width} height={height} pointerEvents="none">
        {slots.map((slot) => (
          <Pin key={slot.book.id} x={slot.pin.x} y={slot.pin.y} />
        ))}
      </Svg>
    </View>
  );
}

function Pin({ x, y }: { x: number; y: number }) {
  return (
    <>
      <Circle cx={x + 1.5} cy={y + 2.5} r={7} fill="#00000040" />
      <Circle cx={x} cy={y} r={7} fill="#C62D24" />
      <Circle cx={x - 2.2} cy={y - 2.2} r={2.2} fill="#FFFFFF" opacity={0.6} />
    </>
  );
}

// Fibres and specks in the kraft paper.
function Grain({ width, height }: { width: number; height: number }) {
  if (!width) return null;
  const marks = Array.from({ length: 70 }, (_, index) => {
    const x = (index * 97.3) % width;
    const y = (index * 53.7 * 3.1) % height;
    return { x, y, long: index % 3 === 0 };
  });
  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={height} pointerEvents="none">
      {marks.map((mark, index) =>
        mark.long ? (
          <Path
            key={index}
            d={`M${mark.x} ${mark.y} q 6 -2 14 1`}
            stroke="#8A6440"
            strokeWidth={0.6}
            opacity={0.35}
            fill="none"
          />
        ) : (
          <Circle key={index} cx={mark.x} cy={mark.y} r={0.9} fill="#7A5634" opacity={0.3} />
        ),
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  board: {
    borderRadius: radii.frame,
    backgroundColor: KRAFT,
    overflow: 'hidden',
  },
  photo: {
    position: 'absolute',
    padding: 8,
    paddingBottom: 6,
    backgroundColor: '#FCFAF5',
    borderRadius: 2,
    alignItems: 'center',
    shadowColor: '#2A1F1A',
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 5 },
  },
  date: {
    fontFamily: fonts.hand,
    fontSize: 19,
    lineHeight: 26,
    color: '#3B2A20',
    marginTop: 2,
  },
  // A strip of clear tape across one corner of the first photo.
  tape: {
    position: 'absolute',
    bottom: -8,
    right: -14,
    width: 52,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.45)',
    transform: [{ rotate: '-28deg' }],
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 32,
  },
  emptyHand: {
    fontFamily: fonts.handStrong,
    fontSize: 24,
    color: '#3B2A20',
    textAlign: 'center',
  },
  emptyNote: {
    color: '#5B3A29',
    textAlign: 'center',
  },
});
