import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { fonts } from '@/theme';

import type { Bookplate as Plate, BookplateOrnament } from './bookplate';

// The ex libris label as the reader designed it, drawn at any size: `u` is
// the title page's unit (its width / 170). The colours are the endpaper's
// own: ink, faded ink and the book's spine for the stamp.

const INK = '#3D4541';
const FADED = '#8A908B';

type BookplateProps = {
  plate: Plate;
  // The name or @handle, whichever the plate shows.
  text: string;
  u: number;
  // The book's spine colour, for the stamp and the label.
  accent: string;
};

export function BookplateLabel({ plate, text, u, accent }: BookplateProps) {
  const ornament = plate.ornament === 'none' ? null : <Ornament kind={plate.ornament} size={13 * u} color={FADED} />;

  if (plate.style === 'framed') {
    return (
      <View style={[styles.framed, { padding: 3 * u, borderWidth: 0.8 * u, borderRadius: 3 * u }]}>
        <View style={[styles.framedInner, { borderWidth: 0.5 * u, borderRadius: 2 * u, paddingVertical: 7 * u, paddingHorizontal: 6 * u, gap: 3 * u }]}>
          {ornament}
          <Text style={[styles.caps, { fontSize: 6.5 * u, letterSpacing: 1.6 * u }]}>EX LIBRIS</Text>
          <Text style={[styles.serif, { fontSize: 13 * u }]} numberOfLines={1} adjustsFontSizeToFit>
            {text}
          </Text>
        </View>
      </View>
    );
  }

  if (plate.style === 'stamp') {
    return (
      <View style={[styles.stampRow, { gap: 6 * u }]}>
        <View
          style={[
            styles.stamp,
            { borderColor: accent, borderWidth: 1.4 * u, borderRadius: 30 * u, paddingVertical: 5 * u, paddingHorizontal: 9 * u, transform: [{ rotate: '-4deg' }] },
          ]}
        >
          <Text style={[styles.caps, { color: accent, fontSize: 5.5 * u, letterSpacing: 1.4 * u }]}>EX LIBRIS</Text>
          <Text style={[styles.stampName, { color: accent, fontSize: 11 * u }]} numberOfLines={1} adjustsFontSizeToFit>
            {/* A name is stamped in capitals; a @handle stays as it is spelled. */}
            {text.startsWith('@') ? text : text.toLocaleUpperCase('tr-TR')}
          </Text>
        </View>
        {plate.ornament === 'none' ? null : <Ornament kind={plate.ornament} size={14 * u} color={accent} />}
      </View>
    );
  }

  if (plate.style === 'label') {
    return (
      <View style={[styles.label, { backgroundColor: accent, borderRadius: 2.5 * u, paddingVertical: 5 * u, paddingHorizontal: 7 * u, gap: 5 * u }]}>
        {plate.ornament === 'none' ? null : <Ornament kind={plate.ornament} size={11 * u} color="rgba(255,255,255,0.85)" />}
        <View style={styles.labelText}>
          <Text style={[styles.caps, styles.onAccent, { fontSize: 5.5 * u, letterSpacing: 1.4 * u }]}>EX LIBRIS</Text>
          <Text style={[styles.labelName, { fontSize: 11 * u }]} numberOfLines={1} adjustsFontSizeToFit>
            {text}
          </Text>
        </View>
      </View>
    );
  }

  // The classic one: small capitals and the name written by hand.
  return (
    <View style={{ gap: 2 * u }}>
      <View style={[styles.classicHead, { gap: 4 * u }]}>
        <Text style={[styles.caps, { fontSize: 7 * u, letterSpacing: 1.2 * u }]}>EX LIBRIS</Text>
        {ornament}
      </View>
      <Text style={[styles.hand, { fontSize: 19 * u }]} numberOfLines={1} adjustsFontSizeToFit>
        {text}
      </Text>
    </View>
  );
}

// Small line drawings on a 24pt grid, like the app's icons.
export function Ornament({ kind, size, color }: { kind: Exclude<BookplateOrnament, 'none'>; size: number; color: string }) {
  const stroke = { stroke: color, strokeWidth: 1.6, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {kind === 'flower' ? (
        <>
          {[0, 72, 144, 216, 288].map((angle) => (
            <Path key={angle} d="M12 12c-2.5-2-2.5-6.5 0-8 2.5 1.5 2.5 6 0 8Z" transform={`rotate(${angle} 12 12)`} {...stroke} />
          ))}
          <Circle cx={12} cy={12} r={1.6} fill={color} />
        </>
      ) : kind === 'star' ? (
        <Path d="m12 3.5 2.5 5.4 5.9.7-4.4 4 1.2 5.8L12 16.5l-5.2 2.9L8 13.6l-4.4-4 5.9-.7L12 3.5Z" {...stroke} />
      ) : kind === 'leaf' ? (
        <>
          <Path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14Z" {...stroke} />
          <Path d="M5 19 14 10" {...stroke} />
        </>
      ) : kind === 'moon' ? (
        <Path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5Z" {...stroke} />
      ) : (
        // A sitting cat seen from behind, its tail curled round.
        <>
          <Path d="M8 9 7 4.5l3 2.5h4l3-2.5L16 9" {...stroke} />
          <Path d="M8 9c-2 2-2.5 5-1.5 8 .6 1.8 2.6 2.5 5.5 2.5s4.9-.7 5.5-2.5c1-3 .5-6-1.5-8" {...stroke} />
          <Path d="M17.5 18c2 0 3-1 3-2.5" {...stroke} />
        </>
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  caps: {
    fontFamily: fonts.sansStrong,
    color: FADED,
  },
  hand: {
    fontFamily: fonts.handStrong,
    color: INK,
  },
  serif: {
    fontFamily: fonts.serifItalic,
    color: INK,
  },
  classicHead: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  framed: {
    alignSelf: 'flex-start',
    borderColor: FADED,
    maxWidth: '100%',
  },
  framedInner: {
    alignItems: 'center',
    borderColor: FADED,
  },
  stampRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stamp: {
    alignItems: 'center',
    maxWidth: '85%',
  },
  stampName: {
    fontFamily: fonts.sansBold,
    letterSpacing: 0.6,
  },
  label: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
  },
  labelText: {
    flexShrink: 1,
  },
  onAccent: {
    color: 'rgba(255,255,255,0.75)',
  },
  labelName: {
    fontFamily: fonts.serif,
    color: '#FFFFFF',
  },
});
