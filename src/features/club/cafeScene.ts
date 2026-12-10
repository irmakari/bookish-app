// The book café a club reads in: one big AI-drawn picture of a cosy library
// café seen from above, drawn for us with its café tables bare, no chairs,
// so the club's readers can be seated at them on their own chairs.
// Everything is measured in the picture's own pixels ("world points"): at
// zoom 1 one of them is one point on screen.
//
// Prototype: the readers are two test characters, a woman and a man, each
// drawn in a few poses and coloured in each reader's avatar colours, and the
// tables were measured by eye.

import type { ImageSourcePropType } from 'react-native';

import type { Body } from '@/features/avatar/avatar';
import {
  ARMFRONT_MAN,
  ARMFRONT_WOMAN,
  ARMSIT_MAN,
  ARMSIT_WOMAN,
  type Figure,
  FRONT_MAN,
  FRONT_WOMAN,
  READER_MAN,
  READER_WOMAN,
  STOOL_WOMAN,
} from '@/features/avatar/figures';

export const ROOM_IMAGE: ImageSourcePropType = require('../../../assets/cafe/cafe-room.jpg');
// A tiny blurred copy that shows at once while the big picture loads.
export const ROOM_PREVIEW: ImageSourcePropType = require('../../../assets/cafe/cafe-room-preview.jpg');
// A band across the middle of the café, small, for the club page's window
// onto the room.
export const ROOM_BANNER: ImageSourcePropType = require('../../../assets/cafe/cafe-banner.jpg');
// The picture is docs/kafe/kafe-masali-v3.webp (1774 x 887), the café made
// wider for a full club of 30, measured in its own pixels and scaled by 1.4
// so its tables are as big as the old café's and the readers keep their size.
// The asset is 2 pixels per point, upscaled and lightly sharpened.
export const WORLD_WIDTH = 2484;
export const WORLD_HEIGHT = 1242;
// The dark ground around the café in the picture, for the space past it:
// the middle of the picture's bottom edge, whose last 17 points fade into it
// so no line shows where the room slides up from under the buttons.
export const GROUND = '#51321d';

// A picture placed in the world by one of its own points (its "foot"): the
// spot on the floor it stands on, as a share of the picture's width and
// height. A mirrored picture is flipped left to right around that point.
export type Placed = {
  width: number;
  height: number;
  footX: number;
  footY: number;
  // Where the head is across the picture, for the bubble above it (the
  // middle unless given), and how far down the picture its top is (the very
  // top unless given).
  headX?: number;
  headTop?: number;
};
export type Sprite = Placed & { source: ImageSourcePropType };
// A reader's picture: a character in layers, drawn in the reader's colours.
export type ReaderSprite = Placed & { figure: Figure };

// How tall a chair stands next to the café's tables; everything a reader
// brings is sized against it. The picture's tables are drawn large, so the
// readers are sized up to sit at them rather than under them.
const CHAIR = 88;

// A reader on their chair, its foot under the chair, so a reader takes a
// chair's place exactly. The chair in the reader picture is 282.5 of its 525
// pixels.
const READER_SCALE = CHAIR / 282.5;
const SIDE = { width: 320 * READER_SCALE, height: 525 * READER_SCALE, footX: 0.28, footY: 0.87, headX: 0.35 };
const READER_SPRITES: Record<Body, ReaderSprite> = {
  woman: { ...SIDE, figure: READER_WOMAN },
  // The men's hair is shorter: their heads start lower in the picture.
  man: { ...SIDE, figure: READER_MAN, headTop: 0.09 },
};

// Drawn facing us, for the seats behind a table: they show down to the
// waist, which rests on the table's far edge (their foot).
const FRONT = { width: 199 * READER_SCALE, height: 558 * READER_SCALE, footX: 0.501, footY: 0.541 };
const FRONT_SPRITES: Record<Body, ReaderSprite> = {
  woman: { ...FRONT, figure: FRONT_WOMAN },
  man: { ...FRONT, figure: FRONT_MAN },
};

// Facing us, without a chair of their own, for the café's armchairs: they
// sit on the armchair in the picture, which so looks the same taken or free.
// The one that faces us first.
const ARMFRONT = { width: 199 * READER_SCALE, height: 558 * READER_SCALE, footX: 0.5, footY: 1 };
const ARMCHAIR_FRONT_SPRITES: Record<Body, ReaderSprite> = {
  woman: { ...ARMFRONT, figure: ARMFRONT_WOMAN },
  man: { ...ARMFRONT, figure: ARMFRONT_MAN },
};
// Cross-legged on the armchairs turned toward the coffee table, placed as
// they were in their own armchair, which stood where the café's does. The
// man's picture is a little wider.
const ARMSIT_SIZES: Record<Body, Placed> = {
  woman: { width: 333 * READER_SCALE, height: 504 * READER_SCALE, footX: 0.5, footY: 1, headX: 0.45 },
  man: { width: 345 * READER_SCALE, height: 485 * READER_SCALE, footX: 0.5, footY: 1, headX: 0.485 },
};
const ARMCHAIR_SIDE_SPRITES: Record<Body, ReaderSprite> = {
  woman: { ...ARMSIT_SIZES.woman, figure: ARMSIT_WOMAN },
  man: { ...ARMSIT_SIZES.man, figure: ARMSIT_MAN },
};
// And on the cream armchair by the window, which faces us: cross-legged too,
// lifted from the spot under it onto its cushion.
const ARMCHAIR_CREAM_SPRITES: Record<Body, ReaderSprite> = {
  woman: { ...ARMCHAIR_SIDE_SPRITES.woman, footX: 0.54, footY: 1.05 },
  man: { ...ARMCHAIR_SIDE_SPRITES.man, footX: 0.54, footY: 1.05 },
};

// Perched on a bar stool, without the stool: they sit on the café's own
// stools at the window bar. Their foot is the middle of the stool's seat,
// under them. Only the woman is drawn this way yet.
const STOOL_SCALE = READER_SCALE * 1.1;
const STOOL_SPRITE: ReaderSprite = {
  width: 270 * STOOL_SCALE,
  height: 493 * STOOL_SCALE,
  footX: 0.315,
  footY: 0.585,
  headX: 0.41,
  figure: STOOL_WOMAN,
};

// The empty chair a free seat shows, the same chair the readers sit on.
export const CHAIR_SPRITE: Sprite = {
  source: require('../../../assets/cafe/chair.png'),
  width: CHAIR * (171 / 270),
  height: CHAIR,
  footX: 0.5,
  footY: 0.98,
};

// A seat: the spot under its chair, which way it faces (a mirrored chair
// faces left), and on which side of the sitter's bubble their name shows, so
// that the names of two people at one table point away from each other. A
// seat `behind` a table is a spot just under the table's far edge instead:
// its reader faces us and is drawn before the table's top (see TABLE_TOPS),
// so only what is above the table shows; it has no empty chair when free, as
// the table would hide it. `depth` places a seat among the others when
// drawing, where its own height on screen would not. Every seat faces us,
// none has its back to us.
export type Seat = {
  id: string;
  x: number;
  y: number;
  mirrored: boolean;
  nameSide: 'left' | 'right';
  behind?: boolean;
  // One of the café's own armchairs: the reader comes with theirs, and a
  // free one needs no chair drawn.
  armchair?: boolean;
  // An armchair that faces us: the reader is drawn from the front.
  facing?: boolean;
  // The cream armchair by the window.
  cream?: boolean;
  // One of the café's own stools at the window bar: the seat is the middle of
  // the stool's top, and a free one needs no chair drawn.
  stool?: boolean;
  depth?: number;
};

// The round café tables in the picture: the middle of each table top and
// which of its seats are used. A top is an ellipse TOP_RADIUS wide either
// way and half that up and down; the table's foot is TABLE_HEIGHT below it.
// A side that would put its reader on the long table or in an armchair has
// no seat.
const TOP_RADIUS = 55;
const TABLE_HEIGHT = 85;
type RoundTable = { id: string; x: number; y: number; left?: boolean; right?: boolean; back?: boolean; rightDepth?: number };
const ROUND_TABLES: RoundTable[] = [
  { id: 'a', x: 968.8, y: 631.4, left: true, right: true },
  // Its left side is the long table's right end.
  { id: 'b', x: 1134, y: 704.2, right: true, back: true },
  // Behind the long table: its right side is on it.
  { id: 'c', x: 812, y: 707, left: true, back: true },
  { id: 'd', x: 1292.2, y: 637, left: true, right: true },
  // By the fire, between the armchairs and the long table's left end.
  { id: 'e', x: 652.4, y: 781.2, left: true },
  { id: 'f', x: 1290.8, y: 786.8, left: true, right: true },
  { id: 'g', x: 1132.6, y: 852.6, left: true, right: true },
  { id: 'h', x: 1510.6, y: 837.2, left: true, right: true, back: true },
  { id: 'i', x: 1834, y: 788.2, left: true, right: true, back: true },
  { id: 'j', x: 968.8, y: 929.6, left: true, right: true },
  { id: 'k', x: 1324.4, y: 970.2, left: true, right: true },
  { id: 'l', x: 1682.8, y: 950.6, left: true, right: true, back: true },
  { id: 'm', x: 2058, y: 882, left: true, right: true, back: true },
];

// The long communal table: its far edge runs up to the right from its left
// corner, and three readers sit side by side behind it at these places.
const longTableFarEdge = (x: number) => 858.2 - 0.4486 * (x - 731.5);
const LONG_TABLE_PLACES = [797, 867, 937];

// The tops of the tables that readers sit behind, cut from the picture, to
// be drawn again over those readers, and likewise other things in the
// picture that stand in front of a reader. `depth` as for seats.
export type TableTop = {
  key: string;
  source: ImageSourcePropType;
  left: number;
  top: number;
  width: number;
  height: number;
  depth: number;
};
export const TABLE_TOPS: TableTop[] = [
  // Late enough that whoever sits at the table's right end is behind its corner.
  { key: 'top-long', source: require('../../../assets/cafe/top-long.png'), left: 725, top: 742, width: 329, height: 161, depth: 840 },
  // The round tables with a seat behind them, each at its table's depth.
  { key: 'top-b', source: require('../../../assets/cafe/top-b.png'), left: 1076, top: 672.7, width: 116, height: 67, depth: 704.2 },
  { key: 'top-c', source: require('../../../assets/cafe/top-c.png'), left: 754, top: 675.5, width: 116, height: 67, depth: 707 },
  { key: 'top-h', source: require('../../../assets/cafe/top-h.png'), left: 1452.6, top: 805.7, width: 116, height: 67, depth: 837.2 },
  { key: 'top-i', source: require('../../../assets/cafe/top-i.png'), left: 1776, top: 756.7, width: 116, height: 67, depth: 788.2 },
  { key: 'top-l', source: require('../../../assets/cafe/top-l.png'), left: 1624.8, top: 919.1, width: 116, height: 67, depth: 950.6 },
  { key: 'top-m', source: require('../../../assets/cafe/top-m.png'), left: 2000, top: 850.5, width: 116, height: 67, depth: 882 },
  // The coffee table by the fire, with its plant and cups, in front of whoever
  // sits in the armchair behind it.
  { key: 'top-coffee', source: require('../../../assets/cafe/top-coffee.png'), left: 493.3, top: 650, width: 97, height: 87.2, depth: 760 },
];

function buildSeats(): Seat[] {
  const seats: Seat[] = [];
  ROUND_TABLES.forEach((table) => {
    const floor = table.y + TABLE_HEIGHT;
    if (table.left) {
      seats.push({
        id: `round-${table.id}-left`,
        x: table.x - TOP_RADIUS - 0.28 * CHAIR,
        y: floor + 0.03 * CHAIR,
        mirrored: false,
        nameSide: 'left',
      });
    }
    if (table.right) {
      seats.push({
        id: `round-${table.id}-right`,
        x: table.x + TOP_RADIUS + 0.25 * CHAIR,
        y: floor + 0.1 * CHAIR,
        mirrored: true,
        nameSide: 'right',
        depth: table.rightDepth,
      });
    }
    if (table.back) {
      seats.push({
        id: `round-${table.id}-back`,
        x: table.x + 6,
        y: table.y - TOP_RADIUS / 2 + 16,
        mirrored: false,
        nameSide: 'right',
        behind: true,
        depth: table.y - 1,
      });
    }
  });
  LONG_TABLE_PLACES.forEach((x, index) => {
    seats.push({
      id: `long-${index}`,
      x,
      y: longTableFarEdge(x) + 8,
      mirrored: false,
      nameSide: index % 2 ? 'right' : 'left',
      behind: true,
      depth: 800 + index,
    });
  });
  // The armchair by the fire that faces us, behind the coffee table: the
  // spot under the reader's feet.
  seats.push({
    id: 'armchair-back',
    x: 555,
    y: 729,
    mirrored: false,
    nameSide: 'right',
    armchair: true,
    facing: true,
  });
  // The two armchairs either side of it, turned toward the table: the spot
  // under each one.
  seats.push({ id: 'armchair-left', x: 396, y: 776, mirrored: false, nameSide: 'left', armchair: true });
  seats.push({ id: 'armchair-right', x: 695, y: 776, mirrored: true, nameSide: 'right', armchair: true });
  // The two cream armchairs by the window that face us: the spot under each.
  // This café has no bar stools; a stool seat is still drawn if a picture
  // brings them back.
  seats.push({ id: 'armchair-window', x: 1595, y: 670, mirrored: false, nameSide: 'left', armchair: true, cream: true });
  seats.push({ id: 'armchair-window-2', x: 1758, y: 710, mirrored: false, nameSide: 'right', armchair: true, cream: true });
  return seats;
}

export const SEATS = buildSeats();

// Whether a reader can take this seat: on a stool only the women, who are
// drawn that way.
export const seatFits = (seat: Seat, body: Body) => !seat.stool || body === 'woman';

// A seat that is part of the café's picture: free, it needs no chair drawn.
export const seatIsInPicture = (seat: Seat) => !!seat.armchair || !!seat.stool;

// The picture for a reader on a seat, and how much of it shows (behind a
// table, down to the waist).
export function readerPicture(seat: Seat, body: Body): { sprite: ReaderSprite; shown: number } {
  if (seat.behind) return { sprite: FRONT_SPRITES[body], shown: FRONT.footY };
  // Down to the ankles: the feet are behind the coffee table.
  if (seat.armchair && seat.facing) return { sprite: ARMCHAIR_FRONT_SPRITES[body], shown: 0.985 };
  if (seat.stool) return { sprite: STOOL_SPRITE, shown: 1 };
  if (seat.cream) return { sprite: ARMCHAIR_CREAM_SPRITES[body], shown: 1 };
  if (seat.armchair) return { sprite: ARMCHAIR_SIDE_SPRITES[body], shown: 1 };
  return { sprite: READER_SPRITES[body], shown: 1 };
}

// The heart of the room, where readers start filling seats from: the long
// table, so its three places fill together.
const HEART = { x: 867, y: 815 };

// Seats from nearest the heart outwards, so readers sit close together.
export const SEATS_BY_NEARNESS = [...SEATS].sort(
  (a, b) => Math.hypot(a.x - HEART.x, a.y - HEART.y) - Math.hypot(b.x - HEART.x, b.y - HEART.y),
);

// Where a sprite's picture goes for a placement, in world points.
export function spriteBox(piece: Placed, x: number, y: number, mirrored: boolean) {
  const footX = (mirrored ? 1 - piece.footX : piece.footX) * piece.width;
  return { left: x - footX, top: y - piece.footY * piece.height, width: piece.width, height: piece.height };
}

// The same number for the same text, to give each reader a steady look.
export function pickFor(text: string, count: number) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(hash) % count;
}
