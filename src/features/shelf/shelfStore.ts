import { useSyncExternalStore } from 'react';

import type { DecorKind } from './decor';
import type { ShelfEntry } from './layout';

// The reader's arrangement. Later this is what drag and drop rewrites.
export const defaultArrangement: ShelfEntry[] = [
  { decor: 'plant' },
  'kurk-mantolu-madonna',
  'tutunamayanlar',
  'icimizdeki-seytan',
  'saatleri-ayarlama',
  'semaver',
  'masumiyet-muzesi',
  { decor: 'candle' },
  'huzur',
  'ask',
  'kar',
  'tehlikeli-oyunlar',
  { decor: 'globe' },
  'sefiller',
  'kucuk-prens',
  'suc-ve-ceza',
  'bir-gun-tek-basina',
  { stack: ['dava', 'donusum'] },
  'yuzyillik-yalnizlik',
  'puslu-kitalar-atlasi',
  { decor: 'frame' },
  { decor: 'cat' },
  'beyaz-dis',
  'madame-bovary',
  { decor: 'mug' },
  'calikusu',
  'benim-adim-kirmizi',
  'aylak-adam',
  'anayurt-oteli',
  { decor: 'candle' },
  'sinekli-bakkal',
];

// Kept on the device, so the reader's arrangement survives a reload.
const KEY = 'bookish.shelf.v1';
const listeners = new Set<() => void>();

function load(): ShelfEntry[] {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? (JSON.parse(saved) as ShelfEntry[]) : defaultArrangement;
  } catch {
    return defaultArrangement;
  }
}

let arrangement = load();

function save(next: ShelfEntry[]) {
  arrangement = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Still rearranged for this session.
  }
  listeners.forEach((listener) => listener());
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

// Takes the entry at `from` out and puts it back so it ends up at `to`.
export function moveEntry(from: number, to: number) {
  if (from === to) return;
  const next = [...arrangement];
  const [entry] = next.splice(from, 1);
  next.splice(to > from ? to - 1 : to, 0, entry);
  save(next);
}

export function addDecor(decor: DecorKind) {
  save([...arrangement, { decor }]);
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
  } else save([...arrangement, id]);
}

export function resetShelf() {
  save(defaultArrangement);
}
