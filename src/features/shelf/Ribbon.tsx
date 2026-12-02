import Svg, { Path } from 'react-native-svg';

import type { Book } from '@/data/books';

// Colours a reader can pick for the ribbon in a book they are reading.
export const ribbonColours = ['#B8322F', '#1F2A36', '#2E6B4F', '#C8A15A', '#7A4E8C', '#E9DFC7'];

// The reader's colour, or one that stands out on this spine: red, unless
// the spine is red itself.
export function ribbonColour(book: Book): string {
  if (book.ribbon) return book.ribbon;
  const value = parseInt(book.spine.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return r > g + 40 && r > b + 40 ? ribbonColours[1] : ribbonColours[0];
}

// How far above the top edge the ribbon arches as it comes out of the pages.
export const RIBBON_ARCH = 3;

// A ribbon coming out of the top of the pages, folding over the top edge and
// hanging down the front of the spine to a forked end. `hang` is how far it
// hangs below the top edge.
export function Ribbon({ colour, width, hang }: { colour: string; width: number; hang: number }) {
  const h = RIBBON_ARCH + hang;
  const fork = Math.min(2.4, hang / 3);
  return (
    <Svg width={width} height={h}>
      <Path
        d={`M0 ${RIBBON_ARCH + 0.5} Q${width / 2} ${-RIBBON_ARCH + 1} ${width} ${RIBBON_ARCH + 0.5} L${width} ${h} L${width / 2} ${h - fork} L0 ${h} Z`}
        fill={colour}
      />
      {/* The fold over the edge, a shade darker. */}
      <Path d={`M0 ${RIBBON_ARCH + 0.4} H${width}`} stroke="#000000" strokeOpacity={0.28} strokeWidth={0.8} />
      {/* A sheen down the satin. */}
      <Path d={`M${width * 0.32} ${RIBBON_ARCH + 1.6} V${h - fork - 1}`} stroke="#FFFFFF" strokeOpacity={0.3} strokeWidth={0.6} />
    </Svg>
  );
}
