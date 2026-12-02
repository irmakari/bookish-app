import { useSyncExternalStore } from 'react';

import type { Book } from '@/data/books';

// Where a spine was on screen when it was tapped, so the opening can start
// from exactly there.
export type SpineRect = { x: number; y: number; width: number; height: number };

// Opening takes a book off the shelf; closing puts it back in the same slot.
// `owner` is whose shelf it came off, when not the reader's own.
// `shutWidth` is set when the book is put back already shut: how wide its
// cover lies in the middle of the page, so it goes from there without opening.
export type Opening = { book: Book; from: SpineRect; mode: 'open' | 'close'; owner?: string; shutWidth?: number };

let opening: Opening | null = null;
// Where each book last left the shelf from, to return it there.
const lastFrom = new Map<string, SpineRect>();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Starts the book coming off the shelf. Ignored while another is opening.
export function openBook(book: Book, from: SpineRect, owner?: string) {
  if (opening) return;
  lastFrom.set(book.id, from);
  opening = { book, from, mode: 'open', owner };
  emit();
}

// Starts the book going back onto the shelf. False when it did not come
// from there, so the caller goes back the ordinary way. `shutWidth` when
// the book lies shut on its page (see Opening).
export function closeBook(book: Book, shutWidth?: number): boolean {
  const from = lastFrom.get(book.id);
  if (opening || !from) return false;
  opening = { book, from, mode: 'close', shutWidth };
  emit();
  return true;
}

export function finishOpening() {
  opening = null;
  emit();
}

export function useOpening(): Opening | null {
  return useSyncExternalStore(subscribe, () => opening);
}
