import { type Book, type BookFormat, bookById } from '@/data/books';
import type { Painting } from '@/data/paintings';
import { paintingById } from '@/data/specialPaintings';

import { decorWidth, type DecorKind } from './decor';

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
      item = { kind: 'decor', decor: entry.decor, index, shelf };
    } else if ('painting' in entry) {
      const painting = paintingById(entry.painting);
      if (painting) item = { kind: 'painting', painting, above: !!entry.above, index, shelf };
    } else {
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

// `lifts` is 1 for a thing standing on top of the one before it.
export type Placement = { xs: number[]; rows: number[]; lifts: number[]; count: number };

// Fills shelves left to right. Each thing stands on the shelf the reader put
// it on, so a shelf can be left half empty; what does not fit there moves to
// the front of the next one. Leftover room stays at the end of a shelf, as
// it does on a real one. The small paintings can go two high: `pairs` is 1
// for a painting and 2 for one put on top of the painting before it, where
// it takes no room of its own. Works from widths alone, so a drag can refill
// the shelves on the UI thread as the book moves.
export function place(
  widths: number[],
  gaps: number[],
  shelves: number[],
  pairs: number[],
  width: number,
): Placement {
  'worklet';
  const xs: number[] = [];
  const rows: number[] = [];
  const lifts: number[] = [];
  let row = 0;
  let used = 0;
  for (let i = 0; i < widths.length; i++) {
    if (shelves[i] > row) {
      row = shelves[i];
      used = 0;
    }
    if (i > 0 && pairs[i] === 2 && pairs[i - 1] >= 1 && rows[i - 1] === row && lifts[i - 1] === 0) {
      xs.push(xs[i - 1]);
      rows.push(row);
      lifts.push(1);
      continue;
    }
    lifts.push(0);
    const gap = used > 0 ? gaps[i] : 0;
    if (used > 0 && used + gap + widths[i] > width) {
      row += 1;
      xs.push(0);
    } else {
      xs.push(used + gap);
    }
    rows.push(row);
    used = xs[i] + widths[i];
  }
  return { xs, rows, lifts, count: row + 1 };
}

// Where a new thing goes on shelves `inner` wide: at the end of the lowest
// shelf with room for it, the one nearest the tray it was picked from, and
// without moving anything already there. Past the end, which opens a shelf
// of its own below, only when no shelf has room. Gives the place in
// `entries` to put it at.
export function roomFor(entries: ShelfEntry[], added: ShelfEntry, inner: number): number {
  const laid = (list: ShelfEntry[]) => {
    const items = shelfItems(list);
    return {
      items,
      placed: place(
        items.map(itemWidth),
        items.map(itemGap),
        items.map((item) => item.shelf),
        items.map(itemPairs),
        inner,
      ),
    };
  };
  const before = laid(entries);
  for (let row = before.placed.count - 1; row >= 0; row--) {
    const last = before.placed.rows.lastIndexOf(row);
    if (last < 0) continue;
    const at = before.items[last].index + 1;
    const after = laid([...entries.slice(0, at), added, ...entries.slice(at)]);
    const fresh = after.items.findIndex((item) => item.index === at);
    if (fresh < 0 || after.placed.count !== before.placed.count || after.placed.rows[fresh] !== row) continue;
    // Everything else stays on the shelf it was on.
    const kept = after.placed.rows.filter((_, position) => position !== fresh);
    if (kept.every((shelfRow, position) => shelfRow === before.placed.rows[position])) return at;
  }
  return entries.length;
}
