import type { DecorKind } from './decor';

// How many of each thing a shelf holds: one of what a home keeps one of,
// two of what comes in pairs, three candles, since candles stand in groups.
export const decorLimit: Record<DecorKind, number> = {
  plant: 2,
  candle: 3,
  cat: 1,
  tabby: 1,
  ginger: 1,
  blackcat: 1,
  tuxedo: 1,
  coffee: 2,
  ivy: 2,
  globe: 1,
  hourglass: 1,
  inkwell: 1,
  glasses: 1,
  snowglobe: 1,
  nazar: 1,
  mug: 2,
  frame: 2,
};

const cats: DecorKind[] = ['cat', 'tabby', 'ginger', 'blackcat', 'tuxedo'];

// Two cats at most, whatever their coats: more and the shelf is a shelter,
// and each one keeps its own animations running.
export const MAX_CATS = 2;

// The books are what the shelf is for. Paintings are earned, so they are
// not counted here.
export const MAX_DECOR = 10;

// 'room' is said by the shelf, not here: the three boards are full.
export type DecorRefusal = 'kind' | 'cats' | 'total' | 'room';

export function isCat(kind: DecorKind): boolean {
  return cats.includes(kind);
}

// Why one more of `kind` cannot go on a shelf already holding `placed`, or
// null when it can. What is already there stays; only adding is held back.
export function decorRefusal(placed: DecorKind[], kind: DecorKind): DecorRefusal | null {
  if (placed.filter((each) => each === kind).length >= decorLimit[kind]) return 'kind';
  if (isCat(kind) && placed.filter(isCat).length >= MAX_CATS) return 'cats';
  if (placed.length >= MAX_DECOR) return 'total';
  return null;
}
