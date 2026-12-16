import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { colors, type ColorName } from '@/theme';

// A small hand-drawn line set on a 24pt grid. Add a glyph here rather than
// pulling in an icon font: the app only needs a handful.
const glyphs = {
  home: <Path d="M3 9.5 12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1V9.5Z" />,
  diary: (
    <>
      <Path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2V4Z" />
      <Path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7V4Z" />
    </>
  ),
  plus: <Path d="M12 5v14M5 12h14" />,
  minus: <Path d="M5 12h14" />,
  collections: <Path d="m19 21-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16Z" />,
  profile: (
    <>
      <Path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <Circle cx={12} cy={7} r={4} />
    </>
  ),
  calendar: (
    <>
      <Rect x={3} y={5} width={18} height={16} rx={3} />
      <Path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  close: <Path d="M18 6 6 18M6 6l12 12" />,
  expand: <Path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />,
  search: (
    <>
      <Circle cx={11} cy={11} r={7} />
      <Path d="m20 20-4-4" />
    </>
  ),
  check: <Path d="m5 12.5 4.5 4.5L19 7.5" />,
  share: (
    <>
      <Path d="M12 3v12M8 7l4-4 4 4" />
      <Path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7" />
    </>
  ),
  club: (
    <>
      <Circle cx={8} cy={6} r={2.5} />
      <Circle cx={16} cy={6} r={2.5} />
      <Path d="M3 12.5c3-1.2 6-1.2 9 .5 3-1.7 6-1.7 9-.5V20c-3-1.2-6-1.2-9 .5-3-1.7-6-1.7-9-.5v-7.5ZM12 13v7.5" />
    </>
  ),
  friends: (
    <>
      <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <Circle cx={9} cy={7} r={4} />
      <Path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" />
    </>
  ),
  addFriend: (
    <>
      <Path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <Circle cx={9} cy={7} r={4} />
      <Path d="M19 8v6M22 11h-6" />
    </>
  ),
  more: (
    <>
      <Circle cx={5} cy={12} r={1} />
      <Circle cx={12} cy={12} r={1} />
      <Circle cx={19} cy={12} r={1} />
    </>
  ),
  pin: (
    <>
      <Path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
      <Circle cx={12} cy={9.5} r={2.5} />
    </>
  ),
  map: (
    <>
      <Path d="m9 4-6 2.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4Z" />
      <Path d="M9 4v13.5M15 6.5V20" />
    </>
  ),
  locate: (
    <>
      <Circle cx={12} cy={12} r={7} />
      <Circle cx={12} cy={12} r={2} />
      <Path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  chevronRight: <Path d="m9 18 6-6-6-6" />,
  chevronLeft: <Path d="m15 18-6-6 6-6" />,
  heart: (
    <Path d="M20.8 4.6a5.5 5.5 0 0 0-7.7 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.7 7.8l1 1 7.8 7.8 7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8Z" />
  ),
  photo: (
    <>
      <Rect x={3} y={4} width={18} height={16} rx={3} />
      <Circle cx={8.5} cy={9.5} r={1.5} />
      <Path d="m21 15-4.5-4.5L7 20" />
    </>
  ),
  star: (
    <Path d="m12 2.5 2.9 5.9 6.6 1-4.75 4.6 1.1 6.5L12 17.4l-5.85 3.1 1.1-6.5L2.5 9.4l6.6-1L12 2.5Z" />
  ),
  shelf: (
    <>
      <Rect x={3} y={3} width={18} height={18} rx={2} />
      <Path d="M3 12h18M7 7v5M10 6v6M14 16v5M17 15v6" />
    </>
  ),
  feed: (
    <>
      <Rect x={4} y={3} width={16} height={18} rx={3} />
      <Path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
  compass: (
    <>
      <Circle cx={12} cy={12} r={9} />
      <Path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </>
  ),
  bookmark: <Path d="M7 3h10v18l-5-4-5 4V3Z" />,
  book: (
    <>
      <Path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5v-15Z" />
      <Path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19" />
    </>
  ),
  edit: <Path d="M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4" />,
  // A sudoku grid, for puzzle books.
  puzzle: <Path d="M4 4h16v16H4zM9.5 4v16M14.5 4v16M4 9.5h16M4 14.5h16" />,
  sparkle: <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />,
  moon: <Path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" />,
  lamp: (
    <>
      <Path d="M8.5 3h7l3.5 8H5l3.5-8Z" />
      <Path d="M12 11v9.5M8.5 20.5h7" />
    </>
  ),
  sun: (
    <>
      <Circle cx={12} cy={12} r={4} />
      <Path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  // Two closing quote marks. The heads are solid, as in print: drawn as
  // outlines they read as the digits 99.
  quote: (
    <>
      <Circle cx={7} cy={9} r={2.5} fill="currentColor" />
      <Path d="M9.5 9c0 4-1.8 6.6-4.5 8" />
      <Circle cx={16.5} cy={9} r={2.5} fill="currentColor" />
      <Path d="M19 9c0 4-1.8 6.6-4.5 8" />
    </>
  ),
  camera: (
    <>
      <Path d="M4 8h3l2-3h6l2 3h3v11H4V8Z" />
      <Circle cx={12} cy={13} r={3.5} />
    </>
  ),
  barcode: <Path d="M4 5v14M7 5v14M11 5v14M14 5v14M17 5v14M20 5v14" />,
  comment: <Path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12Z" />,
  // A reading challenge: a cup with two handles on its foot.
  trophy: (
    <>
      <Path d="M8 4h8v6a4 4 0 0 1-8 0V4Z" />
      <Path d="M8 6H5v1.5a3 3 0 0 0 3 3M16 6h3v1.5a3 3 0 0 1-3 3" />
      <Path d="M12 14v3.5M8.5 20.5h7" />
    </>
  ),
  // Reporting something.
  flag: <Path d="M5 21V4M5 4h11l-2 4 2 4H5" />,
  // Blocking someone: a circle struck through.
  block: (
    <>
      <Circle cx={12} cy={12} r={8.5} />
      <Path d="m6 6 12 12" />
    </>
  ),
  bell: (
    <>
      <Path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2Z" />
      <Path d="M10 21a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  lock: (
    <>
      <Rect x={5} y={11} width={14} height={10} rx={2.5} />
      <Path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
} as const;

export type IconName = keyof typeof glyphs;

type IconProps = {
  name: IconName;
  size?: number;
  color?: ColorName;
  // A fixed colour instead of the theme's, for a surface that keeps its own
  // look whatever the theme (the shelf's exhibition wall).
  tint?: string;
  strokeWidth?: number;
  filled?: boolean;
};

export function Icon({ name, size = 24, color = 'text', tint, strokeWidth = 1.5, filled = false }: IconProps) {
  const ink = tint ?? colors[color];
  return (
    <Svg
      width={size}
      height={size}
      // For a glyph that fills one part of itself (currentColor).
      color={ink}
      viewBox="0 0 24 24"
      fill={filled ? ink : 'none'}
      stroke={ink}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {glyphs[name]}
    </Svg>
  );
}
