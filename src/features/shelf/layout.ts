import { type Book, type BookFormat, bookById } from '@/data/books';
import type { Painting } from '@/data/paintings';
import { paintingById } from '@/data/specialPaintings';

import type { Footing } from './boards';
import { decorWidth } from './decor';
import { type DecorKind, isDecorKind } from './decorKinds';

export { place, type Placement } from './boards';

// What stands on the shelves, in order: books, short stacks of books lying
// flat, the things people keep between them, and the small framed paintings
// of months read every day.
// `index` is the item's place in the arrangement it came from, and `shelf`
// the shelf the reader put it on, counted from the top.
export type ShelfItem =
  | { kind: 'book'; book: Book; index: number; shelf: number }
  | { kind: 'stack'; books: Book[]; index: number; shelf: number }
  | { kind: 'decor'; decor: DecorKind; index: number; shelf: number }
  | { kind: 'painting'; painting: Painting; above: boolean; index: number; shelf: number };

// One entry of an arrangement: a book's id, a decoration, a stack of books
// lying flat, a finished painting by its id, or a break, after which the
// next shelf starts. A painting marked `above` stands on top of the painting
// before it.
export type ShelfEntry =
  | string
  | { decor: DecorKind }
  | { stack: string[] }
  | { painting: string; above?: true }
  | { break: true };

function isBreak(entry: ShelfEntry): entry is { break: true } {
  return typeof entry !== 'string' && 'break' in entry;
}

export function shelfItems(arrangement: ShelfEntry[]): ShelfItem[] {
  const items: ShelfItem[] = [];
  // A shelf only counts once something stands on it, so one that was
  // emptied closes up.
  let shelf = 0;
  let broken = false;
  arrangement.forEach((entry, index) => {
    // A newer version may save an entry this one does not know: it is
    // skipped here and kept in the arrangement, not dropped.
    if (entry === null || (typeof entry !== 'string' && typeof entry !== 'object')) return;
    if (isBreak(entry)) {
      broken = items.length > 0;
      return;
    }
    let item: ShelfItem | undefined;
    if (typeof entry === 'string') {
      // Puzzle books stand on the hobby shelf under the bookcase, should
      // one still be in an arrangement saved before it moved there.
      const book = bookById(entry);
      if (book && !book.hobby) item = { kind: 'book', book, index, shelf };
    } else if ('decor' in entry) {
      if (isDecorKind(entry.decor)) item = { kind: 'decor', decor: entry.decor, index, shelf };
    } else if ('painting' in entry) {
      const painting = paintingById(entry.painting);
      if (painting) item = { kind: 'painting', painting, above: !!entry.above, index, shelf };
    } else if ('stack' in entry && Array.isArray(entry.stack)) {
      const books = entry.stack.map(bookById).filter((book): book is Book => !!book && !book.hobby);
      if (books.length) item = { kind: 'stack', books, index, shelf };
    }
    if (!item) return;
    if (broken) shelf += 1;
    broken = false;
    items.push({ ...item, shelf });
  });
  return items;
}

// The arrangement after a move: the entries at `order`, in that order, with
// a break wherever `shelves` steps to the next shelf, and each painting
// marked by whether `lifts` has it on top of another. An entry with nothing
// to show, such as a book that has not loaded yet, stays behind the thing it
// followed.
export function rearranged(
  entries: ShelfEntry[],
  order: number[],
  shelves: number[],
  lifts: number[],
): ShelfEntry[] {
  const shown = new Set(order);
  const next: ShelfEntry[] = [];
  const behind = new Map<number, ShelfEntry[]>();
  let last = -1;
  entries.forEach((entry, index) => {
    if (shown.has(index)) last = index;
    else if (isBreak(entry)) return;
    else if (last < 0) next.push(entry);
    else behind.set(last, [...(behind.get(last) ?? []), entry]);
  });
  order.forEach((index, position) => {
    if (position > 0 && shelves[position] > shelves[position - 1]) next.push({ break: true });
    const entry = entries[index];
    const standing: ShelfEntry =
      typeof entry === 'object' && 'painting' in entry
        ? lifts[position] === 1
          ? { painting: entry.painting, above: true }
          : { painting: entry.painting }
        : entry;
    next.push(standing, ...(behind.get(index) ?? []));
  });
  return next;
}

// Thicker books take more room: about one point per 22 pages, within reason.
export function spineWidth(book: Book): number {
  return Math.round(Math.min(44, Math.max(16, 12 + book.pages / 22)));
}

const formatHeight: Record<BookFormat, number> = {
  pocket: 0.72,
  standard: 0.83,
  tall: 0.94,
};

export function spineHeight(book: Book, shelfHeight: number): number {
  return Math.round(shelfHeight * formatHeight[book.format]);
}

export const STACK_WIDTH = 74;
// A finished painting on the shelf, frame and all.
export const PAINTING_WIDTH = 46;
export const BOOK_GAP = 1.5;

export function itemWidth(item: ShelfItem): number {
  if (item.kind === 'book') return spineWidth(item.book);
  if (item.kind === 'stack') return STACK_WIDTH;
  if (item.kind === 'painting') return PAINTING_WIDTH;
  return decorWidth[item.decor];
}

// The room kept before a thing that is not first on its shelf: decorations
// stand a little apart from the books.
// For `place`: 1 for a painting, 2 for one put on top of the one before it.
export function itemPairs(item: ShelfItem): number {
  if (item.kind !== 'painting') return 0;
  return item.above ? 2 : 1;
}

export function itemGap(item: ShelfItem): number {
  return BOOK_GAP + (item.kind === 'book' ? 0 : 6);
}

// One footing per thing that can be shown, for working out what fits on the
// boards (see boards.ts).
export function footings(entries: ShelfEntry[]): Footing[] {
  return shelfItems(entries).map((item) => ({
    index: item.index,
    width: itemWidth(item),
    gap: itemGap(item),
    shelf: item.shelf,
    pair: itemPairs(item),
    books: item.kind === 'book' ? [item.book.id] : item.kind === 'stack' ? item.books.map((book) => book.id) : [],
  }));
}
