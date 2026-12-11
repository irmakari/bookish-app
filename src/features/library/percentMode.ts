import { useSyncExternalStore } from 'react';

// Readers on a Kindle see how far they are as a percentage, not a page. A
// book can be followed that way: the reader types a percentage, and it is
// turned into a page of the printed book and kept as that page, so the
// bookmark, the candle, the calendar and the stats all work as before.
//
// Which books are followed by percentage is a choice kept on this phone,
// per book: one book on the Kindle and one on paper can be read side by
// side. It is a way of typing, not data the account needs.

const KEY = 'bookish.percentBooks';

const listeners = new Set<() => void>();
let books = load();

function load(): Set<string> {
  try {
    const saved = localStorage.getItem(KEY);
    return new Set(saved ? (JSON.parse(saved) as string[]) : []);
  } catch {
    return new Set();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setPercentMode(bookId: string, on: boolean) {
  if (books.has(bookId) === on) return;
  const next = new Set(books);
  if (on) next.add(bookId);
  else next.delete(bookId);
  books = next;
  try {
    localStorage.setItem(KEY, JSON.stringify([...next]));
  } catch {
    // Kept for this session only; the next launch starts from pages.
  }
  listeners.forEach((listener) => listener());
}

// Forgets the choices, on sign-out: they belong to the account that made them.
export function resetPercentMode() {
  books = new Set();
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept to remove.
  }
  listeners.forEach((listener) => listener());
}

// Whether this book is followed by percentage. A book whose page count is
// unknown cannot be: there is no page to turn the percentage into.
export function usePercentMode(bookId: string, pages: number): boolean {
  const on = useSyncExternalStore(subscribe, () => books.has(bookId));
  return on && pages > 0;
}

// The page of the printed book a percentage of the way through stands for.
export function pageAt(percent: number, pages: number): number {
  return Math.round((percent / 100) * pages);
}

// How far through the book a page is, as a whole percentage.
export function percentAt(page: number, pages: number): number {
  return pages > 0 ? Math.round((page / pages) * 100) : 0;
}
