import { useSyncExternalStore } from 'react';

import { type Book, dustLevel } from '@/data/books';

// Books the reader has opened in this app since they last gathered dust.
// Opening a book wipes it clean; kept on the device between visits.
const KEY = 'bookish.wiped';
const listeners = new Set<() => void>();

function load(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

let wiped = load();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function wipeDust(id: string) {
  if (wiped.has(id)) return;
  wiped = new Set(wiped).add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...wiped]));
  } catch {
    // Still clean for this session.
  }
  listeners.forEach((listener) => listener());
}

export function useDust(book: Book): number {
  const set = useSyncExternalStore(subscribe, () => wiped);
  return set.has(book.id) ? 0 : dustLevel(book);
}

export function useDustyCount(list: Book[]): number {
  const set = useSyncExternalStore(subscribe, () => wiped);
  return list.filter((book) => !set.has(book.id) && dustLevel(book) > 0).length;
}

export function resetDust() {
  wiped = new Set();
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept to remove.
  }
  listeners.forEach((listener) => listener());
}
