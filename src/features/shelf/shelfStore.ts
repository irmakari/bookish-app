import { useSyncExternalStore } from 'react';

import type { DecorKind } from './decor';
import { decorRefusal, type DecorRefusal } from './decorLimits';
import { roomFor, type ShelfEntry } from './layout';
import { supabase } from '@/lib/supabase';

// A new reader's shelf: empty but for a plant and the reading candle.
export const starterArrangement: ShelfEntry[] = [{ decor: 'plant' }, { decor: 'candle' }];

// Saved to the reader's account, with a copy on the phone for a quick start.
const listeners = new Set<() => void>();
let userId: string | null = null;
let arrangement: ShelfEntry[] = starterArrangement;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
const cacheKey = (id: string) => `bookish.shelf.${id}`;

function save(next: ShelfEntry[]) {
  arrangement = next;
  listeners.forEach((listener) => listener());
  const owner = userId;
  if (!owner) return;
  try {
    localStorage.setItem(cacheKey(owner), JSON.stringify(next));
  } catch {
    // Still rearranged for this session.
  }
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
}

// Swaps in the signed-in reader's arrangement: the phone's copy at once,
// then the account's.
export function loadShelf(owner: string | null) {
  userId = owner;
  clearTimeout(saveTimer);
  if (!owner) {
    arrangement = starterArrangement;
    listeners.forEach((listener) => listener());
    return;
  }
  try {
    const cached = localStorage.getItem(cacheKey(owner));
    arrangement = cached ? (JSON.parse(cached) as ShelfEntry[]) : starterArrangement;
  } catch {
    arrangement = starterArrangement;
  }
  listeners.forEach((listener) => listener());
  supabase
    .from('shelf_layouts')
    .select('entries')
    .eq('user_id', owner)
    .maybeSingle()
    .then(({ data }) => {
      if (userId !== owner || !data) return;
      arrangement = data.entries as ShelfEntry[];
      listeners.forEach((listener) => listener());
    });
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
export function arrangeShelf(next: ShelfEntry[]) {
  save(next);
}

// How wide the shelves are drawn, for finding room for something new. The
// tab and the exhibition can both have a shelf open; the narrower one
// decides, so what fits there fits on both.
const shelfWidths = new Map<symbol, number>();

export function reportShelfWidth(inner: number) {
  const key = Symbol('shelf');
  shelfWidths.set(key, inner);
  return () => {
    shelfWidths.delete(key);
  };
}

// The place of what was just put on the shelf from the tray, for a moment,
// so the shelf can make it grow into view where it landed.
let arrival: number | null = null;
let arrivalTimer: ReturnType<typeof setTimeout> | undefined;

export function arrivalIndex(): number | null {
  return arrival;
}

// Onto the lowest shelf with room for it, rather than always last, where it
// could open a shelf of its own out of sight below the case.
function putOnShelf(entry: ShelfEntry) {
  const inner = shelfWidths.size ? Math.min(...shelfWidths.values()) : 0;
  const at = inner > 0 ? roomFor(arrangement, entry, inner) : arrangement.length;
  clearTimeout(arrivalTimer);
  arrival = at;
  arrivalTimer = setTimeout(() => {
    arrival = null;
  }, 1500);
  save([...arrangement.slice(0, at), entry, ...arrangement.slice(at)]);
}

// The decorations standing on the shelf, one for each.
export function placedDecor(entries: ShelfEntry[]): DecorKind[] {
  return entries.flatMap((entry) => (typeof entry === 'object' && 'decor' in entry ? [entry.decor] : []));
}

// Puts one more on the shelf, unless the shelf already holds as many as it
// may; then nothing changes and the reason comes back.
export function addDecor(decor: DecorKind): DecorRefusal | null {
  const refusal = decorRefusal(placedDecor(arrangement), decor);
  if (refusal) return refusal;
  putOnShelf({ decor });
  return null;
}

// Stands a finished painting on the shelf.
export function addPainting(id: string) {
  putOnShelf({ painting: id });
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
export function toggleBookEntry(id: string) {
  if (hasBook(id)) {
    save(
      arrangement
        .filter((entry) => entry !== id)
        .map((entry) =>
          typeof entry === 'object' && 'stack' in entry ? { stack: entry.stack.filter((b) => b !== id) } : entry,
        )
        .filter((entry) => !(typeof entry === 'object' && 'stack' in entry && entry.stack.length === 0)),
    );
  } else save([...withoutTrailingBreaks(arrangement), id]);
}

// Many books at once, after an import: saved as one change.
export function addBooksToShelf(ids: string[]) {
  const fresh = ids.filter((id) => !hasBook(id));
  if (fresh.length) save([...withoutTrailingBreaks(arrangement), ...fresh]);
}

// A new book goes next to the last thing on the shelves. Taking books off
// leaves behind the breaks that started their shelves; one at the end
// would start a shelf of its own for the next book, under a half empty one.
function withoutTrailingBreaks(entries: ShelfEntry[]): ShelfEntry[] {
  let end = entries.length;
  while (end > 0) {
    const entry = entries[end - 1];
    if (typeof entry === 'object' && 'break' in entry) end -= 1;
    else break;
  }
  return end === entries.length ? entries : entries.slice(0, end);
}

// Back to how the shelf was first set out: every book in the order it was
// added, the plant and the candle first.
export function resetShelf(bookIds: string[]) {
  save([...starterArrangement, ...bookIds]);
}
