// The book café a club reads in: one big AI-drawn picture of a cosy library
// café seen from above, drawn for us with its café tables bare, no chairs,
// so the club's readers can be seated at them on their own chairs.
// Everything is measured in the picture's own pixels ("world points"): at
// zoom 1 one of them is one point on screen.
//
// Prototype: the readers are two test characters, a woman and a man, each
// drawn in a few poses and recoloured five ways, and the tables were measured
// by eye.

import type { ImageSourcePropType } from 'react-native';

export const ROOM_IMAGE: ImageSourcePropType = require('../../../assets/cafe/cafe-room.jpg');
// A tiny blurred copy that shows at once while the big picture loads.
export const ROOM_PREVIEW: ImageSourcePropType = require('../../../assets/cafe/cafe-room-preview.jpg');
export const WORLD_WIDTH = 2000;
export const WORLD_HEIGHT = 1116;
// The dark ground around the café in the picture, for the space past it.
export const GROUND = '#493222';

// A picture placed in the world by one of its own points (its "foot"): the
// spot on the floor it stands on, as a share of the picture's width and
// height. A mirrored picture is flipped left to right around that point.
export type Sprite = {
  source: ImageSourcePropType;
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

// How tall a chair stands next to the café's tables; everything a reader
// brings is sized against it. The picture's tables are drawn large, so the
// readers are sized up to sit at them rather than under them.
const CHAIR = 88;

// A reader on their chair, its foot under the chair, so a reader takes a
// chair's place exactly. The chair in the reader picture is 282.5 of its 525
// pixels.
const READER_SCALE = CHAIR / 282.5;
// Women and men in turn, so a room of readers is mixed.
export const READER_SPRITES: Sprite[] = [
  require('../../../assets/cafe/reader-1.png'),
  require('../../../assets/cafe/reader-m1.png'),
  require('../../../assets/cafe/reader-2.png'),
  require('../../../assets/cafe/reader-m2.png'),
  require('../../../assets/cafe/reader-3.png'),
  require('../../../assets/cafe/reader-m3.png'),
  require('../../../assets/cafe/reader-4.png'),
  require('../../../assets/cafe/reader-m4.png'),
  require('../../../assets/cafe/reader-5.png'),
  require('../../../assets/cafe/reader-m5.png'),
].map((source, index) => ({
  source,
  width: 320 * READER_SCALE,
  height: 525 * READER_SCALE,
  footX: 0.28,
  footY: 0.87,
  headX: 0.35,
  // The men's hair is shorter: their heads start lower in the picture.
  headTop: index % 2 ? 0.09 : 0,
}));

// The same women drawn facing us, for the seats behind a table: they show
// down to the waist, which rests on the table's far edge (their foot).
export const FRONT_SPRITES: Sprite[] = [
  require('../../../assets/cafe/front-1.png'),
  require('../../../assets/cafe/front-2.png'),
  require('../../../assets/cafe/front-3.png'),
  require('../../../assets/cafe/front-4.png'),
  require('../../../assets/cafe/front-5.png'),
].map((source) => ({ source, width: 199 * READER_SCALE, height: 558 * READER_SCALE, footX: 0.501, footY: 0.541 }));

// And the men facing us, drawn to the same frame as the women.
export const FRONT_MEN_SPRITES: Sprite[] = [
  require('../../../assets/cafe/front-m1.png'),
  require('../../../assets/cafe/front-m2.png'),
  require('../../../assets/cafe/front-m3.png'),
  require('../../../assets/cafe/front-m4.png'),
  require('../../../assets/cafe/front-m5.png'),
].map((source) => ({ source, width: 199 * READER_SCALE, height: 558 * READER_SCALE, footX: 0.501, footY: 0.541 }));

// The same women curled up in an armchair, for the armchairs by the fire.
// The picture brings its own armchair, which covers the one in the café.
export const ARMCHAIR_SPRITES: Sprite[] = [
  require('../../../assets/cafe/arm-1.png'),
  require('../../../assets/cafe/arm-2.png'),
  require('../../../assets/cafe/arm-3.png'),
  require('../../../assets/cafe/arm-4.png'),
  require('../../../assets/cafe/arm-5.png'),
].map((source) => ({ source, width: 333 * READER_SCALE, height: 504 * READER_SCALE, footX: 0.5, footY: 1, headX: 0.45 }));

// And in a cream armchair, for the one by the window, drawn a size up to
// cover the café's own, which is a big one.
export const ARMCHAIR_CREAM_SPRITES: Sprite[] = [
  require('../../../assets/cafe/armcream-1.png'),
  require('../../../assets/cafe/armcream-2.png'),
  require('../../../assets/cafe/armcream-3.png'),
  require('../../../assets/cafe/armcream-4.png'),
  require('../../../assets/cafe/armcream-5.png'),
].map((source) => ({
  source,
  width: 333 * READER_SCALE * 1.25,
  height: 504 * READER_SCALE * 1.25,
  footX: 0.5,
  footY: 1,
  headX: 0.45,
}));

// The men in the same two armchairs. Their picture is a little wider.
export const ARMCHAIR_MEN_SPRITES: Sprite[] = [
  require('../../../assets/cafe/arm-m-1.png'),
  require('../../../assets/cafe/arm-m-2.png'),
  require('../../../assets/cafe/arm-m-3.png'),
  require('../../../assets/cafe/arm-m-4.png'),
  require('../../../assets/cafe/arm-m-5.png'),
].map((source) => ({ source, width: 345 * READER_SCALE, height: 485 * READER_SCALE, footX: 0.5, footY: 1, headX: 0.485 }));
export const ARMCHAIR_CREAM_MEN_SPRITES: Sprite[] = [
  require('../../../assets/cafe/armcream-m-1.png'),
  require('../../../assets/cafe/armcream-m-2.png'),
  require('../../../assets/cafe/armcream-m-3.png'),
  require('../../../assets/cafe/armcream-m-4.png'),
  require('../../../assets/cafe/armcream-m-5.png'),
].map((source) => ({
  source,
  width: 345 * READER_SCALE * 1.25,
  height: 485 * READER_SCALE * 1.25,
  footX: 0.5,
  footY: 1,
  headX: 0.485,
}));

// The women perched on a bar stool, without the stool: they sit on the
// café's own stools at the window bar. Their foot is the middle of the
// stool's seat, under them.
const STOOL_SCALE = READER_SCALE * 1.1;
export const STOOL_SPRITES: Sprite[] = [
  require('../../../assets/cafe/stool-1.png'),
  require('../../../assets/cafe/stool-2.png'),
  require('../../../assets/cafe/stool-3.png'),
  require('../../../assets/cafe/stool-4.png'),
  require('../../../assets/cafe/stool-5.png'),
].map((source) => ({
  source,
  width: 270 * STOOL_SCALE,
  height: 493 * STOOL_SCALE,
  footX: 0.315,
  footY: 0.585,
  headX: 0.41,
}));

// The women facing us again, without their wooden chair, for the armchair
// that faces us: they sit on the café's own armchair.
export const ARMCHAIR_FRONT_SPRITES: Sprite[] = [
  require('../../../assets/cafe/armfront-1.png'),
  require('../../../assets/cafe/armfront-2.png'),
  require('../../../assets/cafe/armfront-3.png'),
  require('../../../assets/cafe/armfront-4.png'),
  require('../../../assets/cafe/armfront-5.png'),
].map((source) => ({ source, width: 199 * READER_SCALE, height: 558 * READER_SCALE, footX: 0.5, footY: 1 }));

export const ARMCHAIR_FRONT_MEN_SPRITES: Sprite[] = [
  require('../../../assets/cafe/armfront-m1.png'),
  require('../../../assets/cafe/armfront-m2.png'),
  require('../../../assets/cafe/armfront-m3.png'),
  require('../../../assets/cafe/armfront-m4.png'),
  require('../../../assets/cafe/armfront-m5.png'),
].map((source) => ({ source, width: 199 * READER_SCALE, height: 558 * READER_SCALE, footX: 0.5, footY: 1 }));

// Looks alternate woman, man, woman…; only the women are drawn on a stool
// yet.
export const isWomanLook = (look: number) => look % 2 === 0;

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
// The table right behind the long one has no seats: sitters there would end
// up on the long table.
const TOP_RADIUS = 55;
const TABLE_HEIGHT = 98;
type RoundTable = { id: string; x: number; y: number; left?: boolean; right?: boolean; back?: boolean; rightDepth?: number };
const ROUND_TABLES: RoundTable[] = [
  { id: 'a', x: 1017, y: 652, left: true, right: true },
  { id: 'c', x: 1177, y: 725, left: true, right: true, back: true },
  // Its right side is taken by the cream armchair: the second reader sits behind it.
  { id: 'd', x: 1337, y: 655, left: true, back: true },
  // Its right chair stands behind the long table's corner, which is drawn over it.
  { id: 'e', x: 702, y: 798, left: true, right: true, rightDepth: 830 },
  { id: 'f', x: 1336, y: 800, left: true, right: true },
  { id: 'g', x: 1177.5, y: 875, left: true, right: true, back: true },
  { id: 'h', x: 1018, y: 950, left: true, right: true },
];

// The long communal table: its far edge runs up to the right from its left
// corner, and three readers sit side by side behind it at these places.
const longTableFarEdge = (x: number) => 875 - 0.4708 * (x - 780);
const LONG_TABLE_PLACES = [845, 915, 985];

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
  { key: 'top-long', source: require('../../../assets/cafe/top-long.png'), left: 779, top: 761, width: 317, height: 159, depth: 840 },
  { key: 'top-c', source: require('../../../assets/cafe/top-c.png'), left: 1121, top: 696, width: 113, height: 58, depth: 725 },
  { key: 'top-g', source: require('../../../assets/cafe/top-g.png'), left: 1121, top: 846, width: 113, height: 58, depth: 875 },
  { key: 'top-d', source: require('../../../assets/cafe/top-d.png'), left: 1281, top: 626, width: 113, height: 58, depth: 655 },
  // The coffee table by the fire, with its plant and cups, in front of whoever
  // sits in the armchair behind it.
  { key: 'top-coffee', source: require('../../../assets/cafe/top-coffee.png'), left: 536, top: 676, width: 108, height: 76, depth: 760 },
  // The side table with a plant between the cream armchairs, in front of the
  // feet of whoever sits on the stool behind it.
  { key: 'top-plant', source: require('../../../assets/cafe/top-plant.png'), left: 1476, top: 622, width: 66, height: 62, depth: 700 },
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
    x: 603,
    y: 746,
    mirrored: false,
    nameSide: 'right',
    armchair: true,
    facing: true,
  });
  // The two armchairs either side of it, turned toward the table: the spot
  // under each one.
  seats.push({ id: 'armchair-left', x: 443, y: 793, mirrored: false, nameSide: 'left', armchair: true });
  seats.push({ id: 'armchair-right', x: 742, y: 793, mirrored: true, nameSide: 'right', armchair: true });
  // The cream armchair by the window that faces us: the spot under it.
  seats.push({ id: 'armchair-window', x: 1424, y: 712, mirrored: false, nameSide: 'left', armchair: true, cream: true });
  // Two stools at the window bar, the third and the fifth: the middle of
  // each stool's top. Their sitters have their back to the bar and face the
  // room; on the other stools their legs would end up on the armchairs in
  // front. A stool stands 80 tall, which places it among the others.
  [
    { x: 1582, y: 607 },
    { x: 1702, y: 660 },
  ].forEach((stool, index) => {
    seats.push({
      id: `stool-${index}`,
      x: stool.x,
      y: stool.y,
      mirrored: true,
      nameSide: 'right',
      stool: true,
      depth: stool.y + 80,
    });
  });
  return seats;
}

export const SEATS = buildSeats();

// Whether a reader with this look can take this seat: on a stool only the
// women, who are drawn that way.
export const seatFits = (seat: Seat, look: number) => !seat.stool || isWomanLook(look);

// A seat that is part of the café's picture: free, it needs no chair drawn.
export const seatIsInPicture = (seat: Seat) => !!seat.armchair || !!seat.stool;

// The picture for a reader on a seat, and how much of it shows (behind a
// table, down to the waist).
export function readerPicture(seat: Seat, look: number): { sprite: Sprite; shown: number } {
  const woman = isWomanLook(look);
  if (seat.behind) {
    const sprites = woman ? FRONT_SPRITES : FRONT_MEN_SPRITES;
    const sprite = sprites[Math.floor(look / 2) % sprites.length];
    return { sprite, shown: sprite.footY };
  }
  if (seat.armchair && seat.facing) {
    const sprites = woman ? ARMCHAIR_FRONT_SPRITES : ARMCHAIR_FRONT_MEN_SPRITES;
    // Down to the ankles: the feet are behind the coffee table.
    return { sprite: sprites[Math.floor(look / 2) % sprites.length], shown: 0.985 };
  }
  if (seat.stool) return { sprite: STOOL_SPRITES[Math.floor(look / 2) % STOOL_SPRITES.length], shown: 1 };
  if (seat.armchair) {
    const sprites = seat.cream
      ? woman
        ? ARMCHAIR_CREAM_SPRITES
        : ARMCHAIR_CREAM_MEN_SPRITES
      : woman
        ? ARMCHAIR_SPRITES
        : ARMCHAIR_MEN_SPRITES;
    return { sprite: sprites[Math.floor(look / 2) % sprites.length], shown: 1 };
  }
  return { sprite: READER_SPRITES[look % READER_SPRITES.length], shown: 1 };
}

// The heart of the room, where readers start filling seats from: the long
// table, so its three places fill together.
const HEART = { x: 915, y: 830 };

// Seats from nearest the heart outwards, so readers sit close together.
export const SEATS_BY_NEARNESS = [...SEATS].sort(
  (a, b) => Math.hypot(a.x - HEART.x, a.y - HEART.y) - Math.hypot(b.x - HEART.x, b.y - HEART.y),
);

// Where a sprite's picture goes for a placement, in world points.
export function spriteBox(piece: Sprite, x: number, y: number, mirrored: boolean) {
  const footX = (mirrored ? 1 - piece.footX : piece.footX) * piece.width;
  return { left: x - footX, top: y - piece.footY * piece.height, width: piece.width, height: piece.height };
}

// The same number for the same text, to give each reader a steady look.
export function pickFor(text: string, count: number) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(hash) % count;
}
