import { useSyncExternalStore } from 'react';

import { BOARD_INNER, booksOnBoards, fitIn, swapIn, type Trimmed, trimToBoards, withoutBook } from './boards';
import { type DecorKind, isDecorKind } from './decorKinds';
import { decorRefusal, type DecorRefusal } from './decorLimits';
import { footings, type ShelfEntry } from './layout';
import { supabase } from '@/lib/supabase';

// A new reader's shelf: empty but for a plant and the reading candle.
export const starterArrangement: ShelfEntry[] = [{ decor: 'plant' }, { decor: 'candle' }];

// Saved to the reader's account, with a copy on the phone for a quick start
// and for when there is no connection.
const listeners = new Set<() => void>();
let userId: string | null = null;
let arrangement: ShelfEntry[] = starterArrangement;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const cacheKey = (id: string) => `bookish.shelf.${id}`;

// Whether the boards show the reader's own arrangement: the phone's copy or
// the account's. Until one of them has been read the starter only stands in
// for it (a first sign-in on this phone with no connection), and nothing
// built on it is saved: it would take the place of the real one.
let known = false;
// Something was moved on that stand-in, and waits to hear from the account.
let waiting = false;
// The reader has moved something since the account was asked: its answer is
// older than what is on the boards.
let moved = false;
// The account has been asked and has not answered yet.
let asking = false;

function keepOnPhone(owner: string, entries: ShelfEntry[]) {
  try {
    localStorage.setItem(cacheKey(owner), JSON.stringify(entries));
  } catch {
    // Still there for this session.
  }
}

// Every change is kept to the three boards: what falls past the last one
// goes into the box (see boards.ts). Says what went.
function save(wanted: ShelfEntry[]): Trimmed {
  const trimmed = trimToBoards(wanted, footings, BOARD_INNER);
  const next = trimmed.entries;
  arrangement = next;
  listeners.forEach((listener) => listener());
  const owner = userId;
  if (!owner) return trimmed;
  if (!known) {
    // Moved for this session only. Asks the account again: with its answer
    // the real arrangement comes back, or this one is saved as the first.
    waiting = true;
    readAccount(owner);
    return trimmed;
  }
  moved = true;
  keepOnPhone(owner, next);
  // Several moves in a row are saved once.
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    supabase
      .from('shelf_layouts')
      .upsert({ user_id: owner, entries: next, updated_at: new Date().toISOString() })
      .then(({ error }) => {
        if (error) console.warn('Shelf not saved', error.message);
      });
  }, 600);
  return trimmed;
}

const nothingMoved: Trimmed = { entries: [], boxed: [], dropped: 0 };

// The account's arrangement, onto the boards and into the phone's copy.
function readAccount(owner: string) {
  if (asking) return;
  asking = true;
  supabase
    .from('shelf_layouts')
    .select('entries')
    .eq('user_id', owner)
    .maybeSingle()
    .then(({ data, error }) => {
      asking = false;
      if (userId !== owner) return readAgainFor(owner);
      if (error) return console.warn('Shelf not loaded', error.message);
      // Rearranged while the answer was on its way: the boards are newer.
      if (moved) return;
      known = true;
      if (data) {
        arrangement = data.entries as ShelfEntry[];
        keepOnPhone(owner, arrangement);
        listeners.forEach((listener) => listener());
      } else if (waiting) {
        // A reader with nothing saved yet: what they set out is the first.
        save(arrangement);
      }
      waiting = false;
    }, () => {
      asking = false;
    });
}

// The answer was for the reader before this one; theirs is still to ask for.
function readAgainFor(previous: string) {
  if (userId && userId !== previous) readAccount(userId);
}

// Swaps in the signed-in reader's arrangement: the phone's copy at once,
// then the account's.
export function loadShelf(owner: string | null) {
  userId = owner;
  known = false;
  waiting = false;
  moved = false;
  clearTimeout(saveTimer);
  if (!owner) {
    arrangement = starterArrangement;
    listeners.forEach((listener) => listener());
    return;
  }
  try {
    const cached = localStorage.getItem(cacheKey(owner));
    arrangement = cached ? (JSON.parse(cached) as ShelfEntry[]) : starterArrangement;
    known = cached !== null;
  } catch {
    arrangement = starterArrangement;
  }
  listeners.forEach((listener) => listener());
  readAccount(owner);
}

// Asks the account once more when the first try did not get through, so the
// shelf fills in when the connection is back.
export function loadShelfIfMissing() {
  if (userId && !known) readAccount(userId);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useArrangement(): ShelfEntry[] {
  return useSyncExternalStore(subscribe, () => arrangement);
}

// Writes down a new arrangement, after the reader has moved something.
// Says what a move pushed past the last board into the box.
export function arrangeShelf(next: ShelfEntry[]): Trimmed {
  return save(next);
}

// The books standing on the boards of an arrangement. Everything else of
// the library is in the box.
export function booksOnShelf(entries: ShelfEntry[]): Set<string> {
  return booksOnBoards(footings(entries), BOARD_INNER);
}

// The place of what was just put on the shelf from the tray, for a moment,
// so the shelf can make it grow into view where it landed.
let arrival: number | null = null;
let arrivalTimer: ReturnType<typeof setTimeout> | undefined;

export function arrivalIndex(): number | null {
  return arrival;
}

// Onto the lowest board with room for it, without moving anything already
// there. False when the three boards are full.
function putOnShelf(entry: ShelfEntry, { arrive = true } = {}): boolean {
  const next = fitIn(arrangement, entry, footings, BOARD_INNER);
  if (!next) return false;
  if (arrive) {
    const at = next.findIndex((each, index) => each !== arrangement[index]);
    clearTimeout(arrivalTimer);
    arrival = at < 0 ? next.length - 1 : at;
    arrivalTimer = setTimeout(() => {
      arrival = null;
    }, 1500);
  }
  save(next);
  return true;
}

// The decorations standing on the shelf, one for each.
export function placedDecor(entries: ShelfEntry[]): DecorKind[] {
  return entries.flatMap((entry) => (typeof entry === 'object' && 'decor' in entry && isDecorKind(entry.decor) ? [entry.decor] : []));
}

// Puts one more on the shelf, unless the shelf already holds as many as it
// may; then nothing changes and the reason comes back.
export function addDecor(decor: DecorKind): DecorRefusal | null {
  const refusal = decorRefusal(placedDecor(arrangement), decor);
  if (refusal) return refusal;
  return putOnShelf({ decor }) ? null : 'room';
}

// Stands a finished painting on the shelf. False when there is no room.
export function addPainting(id: string): boolean {
  return putOnShelf({ painting: id });
}

export function removeEntry(index: number) {
  save(arrangement.filter((_, position) => position !== index));
}

export function hasBook(id: string): boolean {
  return arrangement.some((entry) =>
    typeof entry === 'string' ? entry === id : 'stack' in entry && entry.stack.includes(id),
  );
}

export function useHasBook(id: string): boolean {
  const current = useArrangement();
  return current.some((entry) =>
    typeof entry === 'string' ? entry === id : 'stack' in entry && entry.stack.includes(id),
  );
}

// Shelf placement only. Use the library's setStatus/removeFromLibrary, which
// keep the reader's state and the shelf in step.

// Puts a book on the shelf where there is room. False when the boards are
// full: the book then waits in the box.
export function shelveBook(id: string): boolean {
  if (hasBook(id)) return true;
  return putOnShelf(id, { arrive: false });
}

// Takes a book off the shelf, into the box (or out of the library, as the
// caller has it).
export function unshelveBook(id: string) {
  if (hasBook(id)) save(withoutBook(arrangement, id));
}

// Many books at once, after an import: saved as one change. Says how many
// went into the box for want of room.
export function addBooksToShelf(ids: string[]): number {
  let next = arrangement;
  let boxed = 0;
  for (const id of ids) {
    if (next.some((entry) => entry === id || (typeof entry === 'object' && 'stack' in entry && entry.stack.includes(id)))) continue;
    const fitted = fitIn(next, id, footings, BOARD_INNER);
    if (fitted) next = fitted;
    else boxed += 1;
  }
  if (next !== arrangement) save(next);
  return boxed;
}

// Books off the shelf, into the box.
export function boxBooks(ids: string[]) {
  const next = ids.reduce(withoutBook, arrangement);
  if (next !== arrangement) save(next);
}

// A book from the box onto the shelf, where there is room.
export function unboxBook(id: string): boolean {
  return putOnShelf(id);
}

// A book from the box onto the shelf in the place of one there, which goes
// into the box. Says what went into the box: that one, and whatever a
// thicker book pushed past the last board.
export function swapBooks(outId: string, inId: string): Trimmed {
  if (!hasBook(outId) || hasBook(inId)) return nothingMoved;
  const swapped = swapIn(arrangement, outId, inId, footings, BOARD_INNER);
  save(swapped.entries);
  return swapped;
}

// Back to how the shelf was first set out: every book in the order it was
// added, the plant and the candle first.
// Only as many books as the three boards hold; the rest wait in the box.
export function resetShelf(bookIds: string[]) {
  save([...starterArrangement, ...bookIds]);
}
