import { type DecorCategory, decorCategory, type DecorKind } from '@/features/shelf/decorKinds';

// How many of each thing a shelf holds: one of what a home keeps one of,
// two of what comes in pairs.
export const decorLimit: Record<DecorKind, number> = {
  plant: 2,
  candle: 2,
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

// And how many of a family, whatever their kinds. Two cats at most, whatever
// their coats: more and the shelf is a shelter, and each one keeps its own
// animations running.
export const categoryLimit: Record<DecorCategory, number> = {
  cats: 2,
  plants: 3,
  light: 2,
  drinks: 3,
  vintage: 3,
  wall: 2,
  seasonal: 1,
};

// The books are what the shelf is for: three boards leave room for about
// half a board of decorations. Paintings are earned, so they are not counted.
export const MAX_DECOR = 6;

// 'room' is said by the shelf, not here: the three boards are full.
export type DecorRefusal = 'kind' | 'category' | 'total' | 'room';

// Why one more of `kind` cannot go on a shelf already holding `placed`, or
// null when it can. What is already there stays; only adding is held back.
export function decorRefusal(placed: DecorKind[], kind: DecorKind): DecorRefusal | null {
  if (placed.filter((each) => each === kind).length >= decorLimit[kind]) return 'kind';
  const category = decorCategory[kind];
  if (placed.filter((each) => decorCategory[each] === category).length >= categoryLimit[category]) return 'category';
  if (placed.length >= MAX_DECOR) return 'total';
  return null;
}
