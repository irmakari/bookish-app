import { type Book, type BookFormat, bookById } from '@/data/books';

import { decorWidth, type DecorKind } from './decor';

// What stands on the shelves, in order: books, short stacks of books lying
// flat, and the things people keep between them.
// `index` is the item's place in the arrangement it came from.
export type ShelfItem =
  | { kind: 'book'; book: Book; index: number }
  | { kind: 'stack'; books: Book[]; index: number }
  | { kind: 'decor'; decor: DecorKind; index: number };

// One entry of an arrangement: a book's id, a decoration, or a stack of
// books lying flat.
export type ShelfEntry = string | { decor: DecorKind } | { stack: string[] };

export function shelfItems(arrangement: ShelfEntry[]): ShelfItem[] {
  return arrangement.flatMap((entry, index): ShelfItem[] => {
    if (typeof entry === 'string') {
      const book = bookById(entry);
      return book ? [{ kind: 'book', book, index }] : [];
    }
    if ('decor' in entry) return [{ kind: 'decor', decor: entry.decor, index }];
    const books = entry.stack.map(bookById).filter((book): book is Book => !!book);
    return books.length ? [{ kind: 'stack', books, index }] : [];
  });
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
export const BOOK_GAP = 1.5;

export function itemWidth(item: ShelfItem): number {
  if (item.kind === 'book') return spineWidth(item.book);
  if (item.kind === 'stack') return STACK_WIDTH;
  return decorWidth[item.decor];
}

// Fills shelves left to right, starting a new shelf when the next thing
// would not fit. Leftover room stays at the end of a shelf, as it does on a
// real one.
export function fillShelves(items: ShelfItem[], width: number): ShelfItem[][] {
  const shelves: ShelfItem[][] = [[]];
  let used = 0;
  for (const item of items) {
    const needed = itemWidth(item) + (used > 0 ? BOOK_GAP + (item.kind === 'book' ? 0 : 6) : 0);
    if (used + needed > width && used > 0) {
      shelves.push([item]);
      used = itemWidth(item);
    } else {
      shelves[shelves.length - 1].push(item);
      used += needed;
    }
  }
  return shelves;
}
