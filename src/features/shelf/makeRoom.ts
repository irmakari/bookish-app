import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { confirm, showToast } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import { t } from '@/i18n';
import { track } from '@/lib/track';

import { swapBooks } from './shelfStore';

// A book from the box waiting for a place on the full shelf, while the
// reader taps the book on it that goes into the box instead.
let waiting: string | null = null;
const listeners = new Set<() => void>();

function set(next: string | null) {
  waiting = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useWaitingBook(): string | null {
  return useSyncExternalStore(subscribe, () => waiting);
}

export function waitForRoom(id: string) {
  set(id);
}

export function stopWaiting() {
  set(null);
}

// The book tapped on the shelf goes into the box, and the waiting one
// takes its place.
export function makeRoomWith(book: Book) {
  const inId = waiting;
  if (!inId) return;
  set(null);
  const swapped = swapBooks(book.id, inId);
  if (!swapped.boxed.length) return;
  track('shelf_swap');
  const s = t().box;
  const title = bookById(inId)?.title ?? s.books(1);
  showToast(swapped.boxed.length > 1 ? s.swappedMany(title, swapped.boxed.length) : s.swapped(title, book.title));
}

// Said when a new book found the three boards full: it waits in the box,
// or the reader makes room for it on the shelf.
export async function tellNoRoom(id: string, title: string) {
  const s = t().box;
  const makeRoom = await confirm(s.noRoomTitle, s.noRoomBody(title), s.makeRoom, false, s.keepInBox);
  track('shelf_full', { made_room: makeRoom });
  if (!makeRoom) return;
  waitForRoom(id);
  router.navigate('/');
}
