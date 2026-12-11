// The things people keep between their books, family by family, in the
// order the tray shows them. Drawn in decor.tsx; kept apart from the
// drawings so the limits can be read without them.
export const decorKinds = [
  'cat',
  'tabby',
  'ginger',
  'blackcat',
  'tuxedo',
  'plant',
  'ivy',
  'candle',
  'coffee',
  'mug',
  'globe',
  'hourglass',
  'glasses',
  'inkwell',
  'frame',
  'nazar',
  'snowglobe',
] as const;

export type DecorKind = (typeof decorKinds)[number];

// Whether a saved decoration is one this version can draw. A newer version
// may have saved a kind this one does not know yet: it is skipped, not
// dropped, so it is still there on the phone that put it up.
export function isDecorKind(kind: unknown): kind is DecorKind {
  return typeof kind === 'string' && (decorKinds as readonly string[]).includes(kind);
}

// The families the tray groups things into, each with its own limit.
export type DecorCategory = 'cats' | 'plants' | 'light' | 'drinks' | 'vintage' | 'wall' | 'seasonal';

export const decorCategory: Record<DecorKind, DecorCategory> = {
  cat: 'cats',
  tabby: 'cats',
  ginger: 'cats',
  blackcat: 'cats',
  tuxedo: 'cats',
  plant: 'plants',
  ivy: 'plants',
  candle: 'light',
  coffee: 'drinks',
  mug: 'drinks',
  globe: 'vintage',
  hourglass: 'vintage',
  glasses: 'vintage',
  inkwell: 'vintage',
  frame: 'wall',
  nazar: 'wall',
  snowglobe: 'seasonal',
};
