import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

import { colors } from '@/theme';

// The things people keep between their books. Drawn flat and warm, so they
// sit with the spines instead of competing with them.
export type DecorKind = 'plant' | 'globe' | 'candle' | 'cat' | 'mug' | 'frame';

export const decorWidth: Record<DecorKind, number> = {
  plant: 58,
  globe: 56,
  candle: 30,
  cat: 84,
  mug: 42,
  frame: 54,
};

const decorHeight: Record<DecorKind, number> = {
  plant: 92,
  globe: 86,
  candle: 62,
  cat: 50,
  mug: 40,
  frame: 66,
};

export const decorLabel: Record<DecorKind, string> = {
  plant: 'Saksı bitkisi',
  globe: 'Küre',
  candle: 'Mum',
  cat: 'Uyuyan kedi',
  mug: 'Kupa',
  frame: 'Çerçeve',
};

export function Decor({ kind, lit }: { kind: DecorKind; lit: boolean }) {
  const width = decorWidth[kind];
  const height = decorHeight[kind];
  return (
    <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} accessibilityLabel={decorLabel[kind]}>
      {kind === 'plant' ? <Plant /> : null}
      {kind === 'globe' ? <Globe /> : null}
      {kind === 'candle' ? <Candle lit={lit} /> : null}
      {kind === 'cat' ? <Cat /> : null}
      {kind === 'mug' ? <Mug /> : null}
      {kind === 'frame' ? <Frame /> : null}
    </Svg>
  );
}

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

function Cat() {
  return (
    <G>
      {/* Tail curled round the front. */}
      <Path d="M70 44 C 80 44, 84 36, 78 32" stroke="#C98446" strokeWidth={6} strokeLinecap="round" fill="none" />
      <Ellipse cx={46} cy={38} rx={30} ry={13} fill="#D99652" />
      <Path d="M30 30 C 40 26, 52 26, 60 30" stroke="#C07F42" strokeWidth={2.5} fill="none" opacity={0.6} />
      <Path d="M36 28 V36 M44 27 V35 M52 28 V36" stroke="#C07F42" strokeWidth={2} opacity={0.5} />
      {/* Head resting on its paws. */}
      <Circle cx={20} cy={34} r={14} fill="#E3A15E" />
      <Path d="M9 26 L8 13 L18 22Z" fill="#E3A15E" />
      <Path d="M31 26 L32 13 L22 22Z" fill="#E3A15E" />
      <Path d="M10.5 23 L10 17 L15 21Z" fill="#F2C4A0" />
      <Path d="M29.5 23 L30 17 L25 21Z" fill="#F2C4A0" />
      <Path d="M12 34 Q 15 37 18 34" stroke="#5A3A24" strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Path d="M22 34 Q 25 37 28 34" stroke="#5A3A24" strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <Path d="M18.5 38.5 L20 40 L21.5 38.5Z" fill="#B5674A" />
      <Circle cx={12} cy={39} r={2.2} fill="#F2A08A" opacity={0.5} />
      <Circle cx={28} cy={39} r={2.2} fill="#F2A08A" opacity={0.5} />
      <Ellipse cx={22} cy={47} rx={9} ry={3.5} fill="#E8AE70" />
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
