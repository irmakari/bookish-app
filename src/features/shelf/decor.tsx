import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

import { CAT_WIDTH, ShelfCat, ShelfTabby, TABBY_WIDTH } from './ShelfCat';

// The things people keep between their books. Drawn flat and warm, so they
// sit with the spines instead of competing with them.
export type DecorKind =
  | 'plant'
  | 'globe'
  | 'candle'
  | 'cat'
  | 'tabby'
  | 'ginger'
  | 'blackcat'
  | 'tuxedo'
  | 'mug'
  | 'frame'
  | 'coffee'
  | 'hourglass'
  | 'inkwell'
  | 'glasses'
  | 'snowglobe'
  | 'ivy'
  | 'nazar';

export const decorWidth: Record<DecorKind, number> = {
  plant: 58,
  globe: 56,
  candle: 30,
  cat: CAT_WIDTH,
  tabby: TABBY_WIDTH,
  ginger: TABBY_WIDTH,
  blackcat: CAT_WIDTH,
  tuxedo: TABBY_WIDTH,
  mug: 42,
  frame: 54,
  coffee: 54,
  hourglass: 32,
  inkwell: 50,
  glasses: 46,
  snowglobe: 48,
  ivy: 74,
  nazar: 30,
};

const decorHeight: Record<Exclude<DecorKind, 'cat' | 'tabby' | 'ginger' | 'blackcat' | 'tuxedo' | 'ivy'>, number> = {
  plant: 92,
  globe: 86,
  candle: 62,
  mug: 40,
  frame: 66,
  coffee: 46,
  hourglass: 60,
  inkwell: 72,
  glasses: 24,
  snowglobe: 58,
  nazar: 78,
};

export const decorLabel: Record<DecorKind, string> = {
  plant: 'Saksı bitkisi',
  globe: 'Küre',
  candle: 'Mum',
  cat: 'Beyaz kedi',
  tabby: 'Tekir kedi',
  ginger: 'Sarman',
  blackcat: 'Siyah kedi',
  tuxedo: 'Smokin kedi',
  mug: 'Kupa',
  frame: 'Çerçeve',
  coffee: 'Türk kahvesi',
  hourglass: 'Kum saati',
  inkwell: 'Hokka ve kalem',
  glasses: 'Gözlük',
  snowglobe: 'Kar küresi',
  ivy: 'Sarmaşık',
  nazar: 'Nazar boncuğu',
};

// Whether a thing hangs from the board above instead of standing on the shelf.
export function hangs(kind: DecorKind): boolean {
  return kind === 'nazar';
}

// The ivy's drawing, in its own units, and how far of it trails past the
// edge of its shelf.
const IVY = { width: 74, height: 84, trail: 22 };

type DecorProps = {
  kind: DecorKind;
  lit: boolean;
  // Off where there is no shelf edge to trail over, as in the tray.
  edge?: boolean;
};

export function Decor({ kind, lit, edge = true }: DecorProps) {
  // The cats move, so they are drawn in layers of their own.
  if (kind === 'cat') return <ShelfCat label={decorLabel.cat} />;
  if (kind === 'tabby') return <ShelfTabby label={decorLabel.tabby} />;
  if (kind === 'ginger') return <ShelfTabby label={decorLabel.ginger} coat="ginger" />;
  if (kind === 'tuxedo') return <ShelfTabby label={decorLabel.tuxedo} coat="tuxedo" />;
  if (kind === 'blackcat') return <ShelfCat label={decorLabel.blackcat} coat="black" />;
  const width = decorWidth[kind];
  // The ivy stands on the shelf like anything else, and its drawing runs on
  // below it, over the board.
  if (kind === 'ivy') {
    const unit = width / IVY.width;
    const drawn = IVY.height + (edge ? IVY.trail : 0);
    return (
      <View style={{ width, height: IVY.height * unit }}>
        <Svg
          // Out of the layout, or the taller drawing is squeezed to fit.
          style={styles.over}
          width={width}
          height={drawn * unit}
          viewBox={`0 0 ${IVY.width} ${drawn}`}
          accessibilityLabel={decorLabel.ivy}
        >
          <Ivy trailing={edge} />
        </Svg>
      </View>
    );
  }
  const height = decorHeight[kind];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} accessibilityLabel={decorLabel[kind]}>
      {kind === 'plant' ? <Plant /> : null}
      {kind === 'globe' ? <Globe /> : null}
      {kind === 'candle' ? <Candle lit={lit} /> : null}
      {kind === 'mug' ? <Mug /> : null}
      {kind === 'frame' ? <Frame /> : null}
      {kind === 'coffee' ? <Coffee /> : null}
      {kind === 'hourglass' ? <Hourglass /> : null}
      {kind === 'inkwell' ? <Inkwell /> : null}
      {kind === 'glasses' ? <Glasses /> : null}
      {kind === 'snowglobe' ? <SnowGlobe /> : null}
      {kind === 'nazar' ? <Nazar /> : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  over: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
});

function Plant() {
  return (
    <G>
      {/* Leaves, back to front. */}
      <Path d="M29 58 C 14 50, 6 36, 10 22 C 20 30, 27 44, 29 58Z" fill="#4E7A4A" />
      <Path d="M29 58 C 44 50, 52 34, 47 18 C 37 28, 31 42, 29 58Z" fill="#4E7A4A" />
      <Path d="M29 60 C 22 44, 22 24, 29 6 C 36 24, 36 44, 29 60Z" fill="#6A9A5B" />
      <Path d="M29 60 C 16 56, 4 52, 2 40 C 14 40, 24 48, 29 60Z" fill="#6A9A5B" />
      <Path d="M29 60 C 42 56, 54 50, 56 38 C 44 39, 34 48, 29 60Z" fill="#5C8C50" />
      <Path d="M29 58 L29 12" stroke="#3E6239" strokeWidth={1} opacity={0.5} />
      {/* Terracotta pot. */}
      <Path d="M13 62 H45 L41 92 H17 Z" fill="#C0704A" />
      <Rect x={10} y={58} width={38} height={8} rx={2} fill="#D08259" />
      <Path d="M17 70 H41" stroke="#A85E3C" strokeWidth={1} opacity={0.6} />
    </G>
  );
}

function Globe() {
  return (
    <G>
      <Path d="M28 76 V82" stroke="#B08A4E" strokeWidth={3} />
      <Ellipse cx={28} cy={84} rx={14} ry={2.5} fill="#B08A4E" />
      <Path d="M8 40 A 22 22 0 0 0 46 58" stroke="#C9A25E" strokeWidth={2.5} fill="none" />
      <Circle cx={27} cy={42} r={20} fill="#7FA9B8" />
      <Path
        d="M14 34 C 18 28, 26 30, 27 36 C 28 42, 22 44, 20 50 C 16 50, 12 42, 14 34Z"
        fill="#D8C79A"
      />
      <Path d="M32 26 C 38 26, 44 32, 42 38 C 38 40, 34 36, 30 34 C 28 30, 29 27, 32 26Z" fill="#D8C79A" />
      <Path d="M34 46 C 38 44, 42 48, 40 54 C 36 56, 32 52, 34 46Z" fill="#D8C79A" />
      <Circle cx={21} cy={34} r={12} fill="#FFFFFF" opacity={0.08} />
      <Path d="M27 22 V18" stroke="#C9A25E" strokeWidth={2.5} />
    </G>
  );
}

function Candle({ lit }: { lit: boolean }) {
  return (
    <G>
      {lit ? <Circle cx={15} cy={16} r={13} fill={colors.bulb} opacity={0.18} /> : null}
      {lit ? <Circle cx={15} cy={16} r={7} fill={colors.bulb} opacity={0.3} /> : null}
      <Path d="M15 8 C 19 13, 19 19, 15 21 C 11 19, 11 13, 15 8Z" fill={lit ? '#F4B544' : 'transparent'} />
      <Path d="M15 14 C 16.5 16, 16.5 19, 15 20 C 13.5 19, 13.5 16, 15 14Z" fill={lit ? '#FFF1C9' : 'transparent'} />
      <Path d="M15 21 V25" stroke="#3A2A20" strokeWidth={1.2} />
      <Rect x={7} y={25} width={16} height={31} rx={2} fill="#F1E6D2" />
      <Path d="M18 25 C 18 30, 20 31, 20 34" stroke="#E2D4BC" strokeWidth={2} fill="none" />
      <Rect x={4} y={55} width={22} height={7} rx={3} fill="#B08A4E" />
    </G>
  );
}

function Mug() {
  return (
    <G>
      <Path d="M14 10 C 10 6, 18 4, 14 0" stroke={colors.dust} strokeWidth={1.4} fill="none" opacity={0.7} strokeLinecap="round" />
      <Path d="M21 12 C 17 8, 25 6, 21 2" stroke={colors.dust} strokeWidth={1.4} fill="none" opacity={0.7} strokeLinecap="round" />
      <Path d="M30 22 C 40 22, 40 34, 30 34" stroke="#EDE3D3" strokeWidth={4} fill="none" />
      <Path d="M4 16 H32 V34 A 6 6 0 0 1 26 40 H10 A 6 6 0 0 1 4 34 Z" fill="#EDE3D3" />
      <Ellipse cx={18} cy={16} rx={14} ry={2.5} fill="#5B3A29" />
      <Path d="M10 26 H26" stroke="#C0704A" strokeWidth={2} />
    </G>
  );
}

function Frame() {
  return (
    <G>
      <Path d="M40 64 L46 66" stroke="#7A573E" strokeWidth={2} />
      <Rect x={4} y={10} width={44} height={56} rx={2} fill="#B58D6C" />
      <Rect x={9} y={15} width={34} height={46} fill="#F1E6D2" />
      {/* A small landscape: a hill, a tree and a low sun. */}
      <Rect x={9} y={15} width={34} height={28} fill="#C9D8D2" />
      <Circle cx={33} cy={26} r={4} fill="#F0C987" />
      <Path d="M9 43 C 18 34, 28 36, 43 40 V61 H9Z" fill="#8FA87C" />
      <Path d="M18 44 V36" stroke="#5B3A29" strokeWidth={1.5} />
      <Circle cx={18} cy={33} r={5} fill="#5C8C50" />
    </G>
  );
}

// The colours of Iznik tiles: cobalt and red flowers, green leaves, on white.
const TILE = { white: '#F7F3EA', cobalt: '#27489A', red: '#C63D2F', green: '#3F7D4E' };

// Turkish coffee, froth on top, in a cup and saucer painted like Iznik
// tiles. The saucer is tipped a little towards the room, to show its rim.
function Coffee() {
  // Flowers round the saucer's rim, red and blue by turns, a leaf between each.
  const rim = Array.from({ length: 36 }, (_, index) => {
    const angle = (index / 36) * Math.PI * 2;
    return { x: 27 + Math.cos(angle) * 22.5, y: 39 + Math.sin(angle) * 5.5 };
  });
  return (
    <G>
      <Path d="M23 13 C 19 9, 27 7, 23 2" stroke={colors.dust} strokeWidth={1.4} fill="none" opacity={0.7} strokeLinecap="round" />
      <Path d="M31 14 C 27 10, 35 8, 31 4" stroke={colors.dust} strokeWidth={1.4} fill="none" opacity={0.7} strokeLinecap="round" />
      <Ellipse cx={27} cy={39} rx={26} ry={7} fill={TILE.white} />
      <Ellipse cx={27} cy={39} rx={25.3} ry={6.5} stroke={TILE.cobalt} strokeWidth={0.7} fill="none" />
      <Ellipse cx={27} cy={39} rx={19.4} ry={4.4} stroke={TILE.cobalt} strokeWidth={0.7} fill="none" />
      {rim.map((point, index) =>
        index % 2 === 1 ? (
          <Circle key={index} cx={point.x} cy={point.y} r={0.6} fill={TILE.green} />
        ) : (
          <Circle key={index} cx={point.x} cy={point.y} r={1.15} fill={index % 4 === 0 ? TILE.red : TILE.cobalt} />
        ),
      )}
      {/* The cup's shadow in the well of the saucer. */}
      <Ellipse cx={27} cy={40.4} rx={11.5} ry={2.4} fill="#D9D2C4" />
      <Path d="M37 25 C 45 24, 45 34, 36 34" stroke={TILE.white} strokeWidth={3} fill="none" strokeLinecap="round" />
      <Path d="M15 19 H39 L36.6 37 C 36.3 39.4, 34.6 41, 32 41 H22 C 19.4 41, 17.7 39.4, 17.4 37 Z" fill={TILE.white} />
      {/* Round the cup, tulips with a leaf at each side, between two blue lines. */}
      <Path d="M15.7 24.2 H38.3 M17 34 H37" stroke={TILE.cobalt} strokeWidth={0.9} />
      {[20.5, 27, 33.5].map((x) => (
        <G key={x}>
          <Path
            d={`M${x - 2.4} 32.4 Q ${x - 2.6} 30 ${x - 1.2} 28.8 M${x + 2.4} 32.4 Q ${x + 2.6} 30 ${x + 1.2} 28.8`}
            stroke={TILE.green}
            strokeWidth={0.9}
            strokeLinecap="round"
            fill="none"
          />
          <Path d={`M${x} 32.2 C ${x - 2.2} 30.6, ${x - 1.7} 27.6, ${x} 26 C ${x + 1.7} 27.6, ${x + 2.2} 30.6, ${x} 32.2 Z`} fill={TILE.red} />
        </G>
      ))}
      <Circle cx={23.75} cy={27.2} r={0.9} fill={TILE.cobalt} />
      <Circle cx={30.25} cy={27.2} r={0.9} fill={TILE.cobalt} />
      {/* Coffee to the brim. */}
      <Ellipse cx={27} cy={19} rx={12} ry={2.6} fill="#E9E2D3" />
      <Ellipse cx={27} cy={19} rx={11} ry={2} fill="#3B2416" />
      <Ellipse cx={25.5} cy={18.8} rx={6.5} ry={1.1} fill="#8A5E38" />
    </G>
  );
}

const BRASS = '#B08A4E';
const BRASS_LIGHT = '#C9A25E';
const BRASS_DARK = '#8E6E3C';

function Hourglass() {
  return (
    <G>
      <Rect x={5} y={6} width={2} height={49} fill={BRASS_DARK} />
      <Rect x={25} y={6} width={2} height={49} fill={BRASS_DARK} />
      {/* Sand still to run, the thread of it falling, and the heap below. */}
      <Path d="M11.2 17 H20.8 C 19.8 23, 17 26.5, 16 29.5 C 15 26.5, 12.2 23, 11.2 17 Z" fill="#E3B866" />
      <Path d="M16 30 V46" stroke="#E3B866" strokeWidth={0.9} />
      <Path d="M10 54 C 10.5 48, 13.5 45.5, 16 44.5 C 18.5 45.5, 21.5 48, 22 54 Z" fill="#E3B866" />
      <Path
        d="M9 7 H23 C 23 20, 17.6 26, 17.6 30.5 C 17.6 35, 23 41, 23 54 H9 C 9 41, 14.4 35, 14.4 30.5 C 14.4 26, 9 20, 9 7 Z"
        fill="#DCE9E6"
        fillOpacity={0.2}
        stroke="#E8F1EE"
        strokeOpacity={0.65}
        strokeWidth={0.8}
      />
      <Path d="M11.4 10 C 11.6 15, 12.6 19, 14 22" stroke="#FFFFFF" strokeWidth={1} strokeLinecap="round" fill="none" opacity={0.5} />
      <Rect x={3} y={2} width={26} height={5} rx={1.5} fill={BRASS} />
      <Rect x={3} y={2} width={26} height={1.4} rx={0.7} fill={BRASS_LIGHT} />
      <Rect x={3} y={54} width={26} height={6} rx={1.5} fill={BRASS} />
      <Rect x={3} y={54} width={26} height={1.4} rx={0.7} fill={BRASS_LIGHT} />
    </G>
  );
}

// A bottle of ink with a quill standing in it.
function Inkwell() {
  return (
    <G>
      {/* The feather: its shaded half, its light half, the shaft, a few barbs. */}
      <Path d="M24 35 C 22 23, 30 9, 46 2 C 47 15, 41 27, 28 35 Z" fill="#DCD4C3" />
      <Path d="M24 35 C 22 23, 30 9, 46 2 C 38 12, 30 23, 24 35 Z" fill="#F5F0E6" />
      <Path d="M21 42 L46 2" stroke="#B9AE98" strokeWidth={1} strokeLinecap="round" />
      <Path d="M31 23 L36 22.5 M34 18 L39.5 17 M37.5 13 L43 11.5" stroke="#B9AE98" strokeWidth={0.7} strokeLinecap="round" />
      <Path
        d="M8 53 C 8 48, 12 46.5, 14 46 V42 H28 V46 C 30 46.5, 34 48, 34 53 V66 C 34 69.5, 31.5 72, 28 72 H14 C 10.5 72, 8 69.5, 8 66 Z"
        fill="#1D2947"
      />
      <Path d="M11 54 C 11 51, 12.5 49.5, 14.5 49" stroke="#FFFFFF" strokeWidth={1.2} strokeLinecap="round" fill="none" opacity={0.3} />
      <Rect x={12.5} y={39} width={17} height={4.5} rx={1.2} fill={BRASS} />
      <Rect x={12.5} y={39} width={17} height={1.3} rx={0.6} fill={BRASS_LIGHT} />
      <Rect x={13} y={55} width={16} height={10} rx={1} fill="#EFE4CC" />
      <Path d="M16 58.5 H26 M17.5 61.5 H24.5" stroke="#1D2947" strokeWidth={0.9} strokeLinecap="round" opacity={0.7} />
    </G>
  );
}

// Round brass reading glasses, folded and set down.
function Glasses() {
  return (
    <G>
      {/* The arms, folded behind the lenses. */}
      <Path d="M3 12 L43 15.5 M43 12 L3 15.5" stroke={BRASS_DARK} strokeWidth={1.1} strokeLinecap="round" opacity={0.75} />
      <Circle cx={12} cy={13.5} r={9} fill="#DCE9E6" fillOpacity={0.16} stroke={BRASS_LIGHT} strokeWidth={1.7} />
      <Circle cx={34} cy={13.5} r={9} fill="#DCE9E6" fillOpacity={0.16} stroke={BRASS_LIGHT} strokeWidth={1.7} />
      <Path d="M20.6 11.5 Q 23 8.2 25.4 11.5" stroke={BRASS_LIGHT} strokeWidth={1.7} strokeLinecap="round" fill="none" />
      <Path d="M7 10.5 Q 8.5 7.5 11.5 7" stroke="#FFFFFF" strokeWidth={1.1} strokeLinecap="round" fill="none" opacity={0.55} />
      <Path d="M29 10.5 Q 30.5 7.5 33.5 7" stroke="#FFFFFF" strokeWidth={1.1} strokeLinecap="round" fill="none" opacity={0.55} />
    </G>
  );
}

// A small winter inside a glass ball: a cottage with a lit window, a pine.
function SnowGlobe() {
  const flakes = [
    [12, 16], [19, 9], [27, 13], [34, 9], [37, 20], [30, 19], [9, 26], [23, 22], [15, 31], [39, 30], [22, 6], [33, 26],
  ];
  return (
    <G>
      <Circle cx={24} cy={25} r={21} fill="#9CC3D3" fillOpacity={0.22} />
      <Path d="M17 16 L22.5 26.5 H19.8 L24 35.5 H10 L14.2 26.5 H11.5 Z" fill="#3F7D4E" />
      <Rect x={26.5} y={28} width={10} height={8.5} fill="#C0704A" />
      <Path d="M24.5 28.6 L31.5 21.8 L38.5 28.6 Z" fill="#8E2F2A" />
      <Path d="M25.4 27.8 L31.5 21.8 L37.6 27.8" stroke="#F7F7F2" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Rect x={30.2} y={30.6} width={2.8} height={3.2} fill={colors.bulb} />
      <Path d="M6.8 37 Q 15 33.4 24 36 T 41.2 37 A 21 21 0 0 1 6.8 37 Z" fill="#F7F7F2" />
      {flakes.map(([x, y]) => (
        <Circle key={`${x}-${y}`} cx={x} cy={y} r={0.8} fill="#FFFFFF" opacity={0.9} />
      ))}
      <Circle cx={24} cy={25} r={21} fill="none" stroke="#E8F1EE" strokeOpacity={0.7} strokeWidth={1} />
      <Path d="M8.5 19 A 17 17 0 0 1 17.5 8.6" stroke="#FFFFFF" strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.55} />
      <Path d="M9 47 H39 L42 58 H6 Z" fill="#7A573E" />
      <Path d="M8.4 49.5 H39.6" stroke="#5E4230" strokeWidth={1} opacity={0.6} />
      <Rect x={8} y={44.5} width={32} height={4} rx={1.5} fill={BRASS} />
      <Rect x={8} y={44.5} width={32} height={1.2} rx={0.6} fill={BRASS_LIGHT} />
    </G>
  );
}

// A blue glass eye on a cord, hung from the board above, a tassel under it.
function Nazar() {
  return (
    <G>
      <Path d="M15 0 V34" stroke="#E8DFCC" strokeWidth={1} />
      <Circle cx={15} cy={32.5} r={2} fill={BRASS_LIGHT} />
      <Circle cx={15} cy={48} r={13} fill="#1F4AA8" />
      <Circle cx={15} cy={48} r={8.8} fill="#F7F7F2" />
      <Circle cx={15} cy={48} r={5.8} fill="#5DB4E8" />
      <Circle cx={15} cy={48} r={2.7} fill="#111827" />
      <Path d="M5.6 43.5 A 10.5 10.5 0 0 1 12 38" stroke="#FFFFFF" strokeWidth={1.4} strokeLinecap="round" fill="none" opacity={0.4} />
      <Path d="M15 61 V66" stroke="#E8DFCC" strokeWidth={1} />
      <Circle cx={15} cy={65.5} r={1.9} fill="#5DB4E8" />
      <Path d="M15 69 L12.4 78 M15 69 V78 M15 69 L17.6 78" stroke="#1F4AA8" strokeWidth={1.3} strokeLinecap="round" />
      <Circle cx={15} cy={69} r={1.6} fill={BRASS_LIGHT} />
    </G>
  );
}

const IVY_GREENS = ['#5C8C50', '#4E7A4A', '#6FA05F'];

// One heart-shaped leaf, its tip turned to `angle`.
function IvyLeaf({ x, y, angle, size, tone }: { x: number; y: number; angle: number; size: number; tone: number }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
      <Path
        d="M0 -3.2 C 1.2 -5.4, 5.3 -4.7, 5 -1 C 4.8 2, 2 4, 0 6 C -2 4, -4.8 2, -5 -1 C -5.3 -4.7, -1.2 -5.4, 0 -3.2 Z"
        fill={IVY_GREENS[tone % IVY_GREENS.length]}
      />
      <Path d="M0 -2.4 V4" stroke="#3E6239" strokeWidth={0.6} strokeLinecap="round" opacity={0.45} />
    </G>
  );
}

// Ivy in a glazed pot: a full head of leaves, a stem down each side and, on
// a shelf, on down past the edge of the board.
function Ivy({ trailing }: { trailing: boolean }) {
  // Leaves on the stems beside the pot, then the head, back to front:
  // x, y, angle, size.
  const leaves = [
    [10, 61, 35, 1], [6.5, 72, -20, 1], [64, 61, -35, 1], [67.5, 72, 20, 0.95],
    [17, 38, 55, 1.15], [57, 38, -55, 1.15], [26, 25, 28, 1.2], [48, 25, -28, 1.2], [37, 18, 0, 1.25],
    [23, 48, 40, 1.05], [51, 48, -40, 1.05], [31, 35, 12, 1.15], [43, 35, -12, 1.15], [37, 46, 0, 1.2],
    [40.5, 63, -35, 0.7], [36.5, 73, 8, 0.85],
  ];
  // And those past the edge, drawn only where there is one.
  const trailed = [
    [10.5, 84, 20, 0.95], [6.5, 93, -18, 0.9], [9.5, 100.5, 6, 0.8], [64, 83, -18, 0.9], [67.5, 91.5, 12, 0.8],
  ];
  return (
    <G>
      <Path
        d="M26 53 C 13 52, 7 62, 9 77 M48 53 C 61 52, 67 61, 65 76"
        stroke="#3E6239"
        strokeWidth={1.3}
        strokeLinecap="round"
        fill="none"
      />
      {trailing ? (
        <Path
          d="M9 77 C 10 86, 6 93, 9 100 M65 76 C 64 83, 68 88, 66.5 92"
          stroke="#3E6239"
          strokeWidth={1.3}
          strokeLinecap="round"
          fill="none"
        />
      ) : null}
      <Path d="M24 57 H50 L47 84 H27 Z" fill="#EDE3D3" />
      <Path d="M43 57 H50 L47 84 H42 Z" fill="#DDD2BF" />
      <Path d="M25 66 H49 L48.2 73 H25.8 Z" fill="#8FA87C" />
      <Rect x={21} y={50} width={32} height={8} rx={2.5} fill="#F6EFE3" />
      <Path d="M38 55 C 40.5 62, 35 66, 36.5 72" stroke="#3E6239" strokeWidth={1.3} strokeLinecap="round" fill="none" />
      {(trailing ? [...leaves, ...trailed] : leaves).map(([x, y, angle, size], index) => (
        <IvyLeaf key={index} x={x} y={y} angle={angle} size={size} tone={index} />
      ))}
    </G>
  );
}
