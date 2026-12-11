import type { ShelfEntry } from './layout';

// The bookcase has three boards. What does not fit on them waits in the box
// under the case: books are not taken out of the library, they are only not
// on show. Plan: docs/mvp-ve-plus-analizi.md, 1.1.1.
export const BOARDS = 3;

// How wide a board is inside the case on a 375 point phone: the screen less
// the page's margins (24 each side), the uprights (10) and the room kept at
// each end (10). Every phone lays the shelves out this wide, so the same
// things fit on three boards everywhere, on a friend's phone too; a wider
// one leaves a little more room at the end of each board, as a real case
// does.
export const BOARD_INNER = 375 - 2 * 24 - 2 * 10 - 2 * 10;

export function boardInner(measured: number): number {
  return Math.min(measured, BOARD_INNER);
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

// One thing on the shelves as the layout sees it: its place in the
// arrangement, its room, the shelf the reader put it on, whether it is a
// painting (see `place`), and the books it is, if any. Decorations and
// paintings are no books.
export type Footing = { index: number; width: number; gap: number; shelf: number; pair: number; books: string[] };

// Turns an arrangement into footings. Things that cannot be shown, such as
// a book not loaded yet, are left out: they take no room.
export type Measure = (entries: ShelfEntry[]) => Footing[];

function laid(footings: Footing[], inner: number): Placement {
  return place(
    footings.map((each) => each.width),
    footings.map((each) => each.gap),
    footings.map((each) => each.shelf),
    footings.map((each) => each.pair),
    inner,
  );
}

function isBreak(entry: ShelfEntry): boolean {
  return typeof entry !== 'string' && 'break' in entry;
}

// The books standing on the boards.
export function booksOnBoards(footings: Footing[], inner: number): Set<string> {
  const { rows } = laid(footings, inner);
  return new Set(footings.flatMap((each, i) => (rows[i] < BOARDS ? each.books : [])));
}

// What falls past the last board. Shelves only ever fill downwards, so it is
// always the end of the arrangement.
export function pastBoards(footings: Footing[], inner: number): Footing[] {
  const { rows } = laid(footings, inner);
  return footings.filter((_, i) => rows[i] >= BOARDS);
}

// The arrangement without the entries at `drop`, and without breaks left at
// its end, which would only open an empty shelf.
function without(entries: ShelfEntry[], drop: Set<number>): ShelfEntry[] {
  const kept = entries.filter((_, index) => !drop.has(index));
  while (kept.length && isBreak(kept[kept.length - 1])) kept.pop();
  return kept;
}

// `entries` with `added` put where there is room on the boards: at the end
// of the lowest board with room for it, the one nearest the box and the
// tray, without moving anything already there. Null when no board has room.
export function fitIn(entries: ShelfEntry[], added: ShelfEntry, measure: Measure, inner: number): ShelfEntry[] | null {
  const before = measure(entries);
  const placed = laid(before, inner);
  const shown = before.filter((_, i) => placed.rows[i] < BOARDS);
  const visible = (next: ShelfEntry[], at: number) => {
    const after = measure(next);
    const rows = laid(after, inner).rows;
    const fresh = after.findIndex((each) => each.index === at);
    if (fresh < 0 || rows[fresh] >= BOARDS) return null;
    return { after, rows, fresh };
  };
  for (let row = Math.min(placed.count, BOARDS) - 1; row >= 0; row--) {
    const last = placed.rows.lastIndexOf(row);
    if (last < 0) continue;
    const at = before[last].index + 1;
    const next = [...entries.slice(0, at), added, ...entries.slice(at)];
    const seen = visible(next, at);
    if (!seen || seen.rows[seen.fresh] !== row) continue;
    // Everything else stays on the board it was on.
    const kept = seen.rows.filter((_, position) => position !== seen.fresh);
    if (kept.every((board, position) => board === placed.rows[position])) return next;
  }
  // Every board in use is full, or there is nothing yet: an empty board
  // below, if there is one, starts with it.
  if (shown.length === 0) {
    const next = [...without(entries, new Set()), added];
    return visible(next, next.length - 1) ? next : null;
  }
  if (placed.count < BOARDS) {
    const tidy = without(entries, new Set());
    const next = [...tidy, { break: true } as ShelfEntry, added];
    return visible(next, next.length - 1) ? next : null;
  }
  return null;
}

export type Trimmed = {
  entries: ShelfEntry[];
  // Books that went into the box.
  boxed: string[];
  // Decorations and paintings that fitted nowhere and were taken off.
  dropped: number;
};

// Keeps the arrangement to the boards: books past the last one go into the
// box. A decoration or painting pushed past it is put back where there is
// still room, or else taken off (the tray still has it).
export function trimToBoards(entries: ShelfEntry[], measure: Measure, inner: number): Trimmed {
  const past = pastBoards(measure(entries), inner);
  if (!past.length) return { entries, boxed: [], dropped: 0 };
  let kept = without(entries, new Set(past.map((each) => each.index)));
  let dropped = 0;
  for (const each of past) {
    if (each.books.length) continue;
    const back = fitIn(kept, entries[each.index], measure, inner);
    if (back) kept = back;
    else dropped += 1;
  }
  return { entries: kept, boxed: past.flatMap((each) => each.books), dropped };
}

// Takes a book out of the arrangement, wherever it stands: alone, or in a
// stack, which goes when it is left empty.
export function withoutBook(entries: ShelfEntry[], id: string): ShelfEntry[] {
  return without(
    entries
      .filter((entry) => entry !== id)
      .map((entry) =>
        typeof entry === 'object' && 'stack' in entry ? { stack: entry.stack.filter((book) => book !== id) } : entry,
      )
      .filter((entry) => !(typeof entry === 'object' && 'stack' in entry && entry.stack.length === 0)),
    new Set(),
  );
}

// Puts `inId` from the box on the shelf in the place of `outId`, which goes
// into the box. A thicker book may push the last thing on its board on to
// the next, and so on: whatever falls past the last board goes into the box
// too. Should the new book itself not fit where the old one stood, it starts
// that board instead.
export function swapIn(entries: ShelfEntry[], outId: string, inId: string, measure: Measure, inner: number): Trimmed {
  const swapped = entries.map((entry) => {
    if (entry === outId) return inId;
    if (typeof entry === 'object' && 'stack' in entry && entry.stack.includes(outId)) {
      return { stack: entry.stack.map((book) => (book === outId ? inId : book)) };
    }
    return entry;
  });
  let trimmed = trimToBoards(swapped, measure, inner);
  if (trimmed.boxed.includes(inId)) {
    const before = measure(entries);
    const rows = laid(before, inner).rows;
    const out = before.findIndex((each) => each.books.includes(outId));
    const first = out < 0 ? -1 : rows.indexOf(rows[out]);
    if (first >= 0) {
      // The book that left stood at or after the board's first thing, so
      // taking it out leaves that place where it was.
      const at = before[first].index;
      const rest = withoutBook(entries, outId);
      trimmed = trimToBoards([...rest.slice(0, at), inId, ...rest.slice(at)], measure, inner);
    }
  }
  const boxed = trimmed.boxed.filter((id) => id !== inId);
  return { ...trimmed, boxed: boxed.includes(outId) ? boxed : [outId, ...boxed] };
}
