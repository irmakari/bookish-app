import { useEffect, useSyncExternalStore } from 'react';

import { showToast } from '@/components/ui';
import type { Book } from '@/data/books';
import { fetchUnknownBooks, saveToCatalogue } from '@/features/library/libraryStore';
import { supabase } from '@/lib/supabase';

// The reader's wish list: books they would like to read or own one day,
// apart from their shelf. Newest first. A copy stays on the phone so it
// shows before the network answers.

type State = { userId: string | null; ids: string[] };

const empty: State = { userId: null, ids: [] };
const cacheKey = (userId: string) => `bookish.wishlist.${userId}`;
const listeners = new Set<() => void>();
let state: State = empty;

function commit(next: State) {
  state = next;
  if (next.userId) {
    try {
      localStorage.setItem(cacheKey(next.userId), JSON.stringify(next.ids));
    } catch {
      // Still applied for this session.
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useWishlist(): string[] {
  return useSyncExternalStore(subscribe, () => state).ids;
}

export function isWished(bookId: string, ids: string[] = state.ids): boolean {
  return ids.includes(bookId);
}

async function refresh(userId: string) {
  const { data, error } = await supabase
    .from('wishlist')
    .select('book_id')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) {
    console.warn('Wish list not loaded', error.message);
    return;
  }
  const ids = (data ?? []).map((row) => row.book_id as string);
  await fetchUnknownBooks(ids);
  if (state.userId === userId) commit({ userId, ids });
}

// Swaps in the signed-in reader's wish list: the phone's copy, then the account's.
export function useWishlistSync(userId: string | null) {
  useEffect(() => {
    if (!userId) {
      commit(empty);
      return;
    }
    try {
      const cached = localStorage.getItem(cacheKey(userId));
      commit({ userId, ids: cached ? (JSON.parse(cached) as string[]) : [] });
    } catch {
      commit({ userId, ids: [] });
    }
    refresh(userId);
  }, [userId]);
}

export async function addToWishlist(book: Book) {
  const userId = state.userId;
  if (!userId || isWished(book.id)) return;
  commit({ ...state, ids: [book.id, ...state.ids] });
  try {
    await saveToCatalogue(book);
    const { error } = await supabase.from('wishlist').insert({ user_id: userId, book_id: book.id });
    if (error) throw error;
  } catch (error) {
    console.warn('Not saved: wish', (error as Error).message);
    showToast('İstek listene eklenemedi. İnternetini kontrol et.');
    commit({ ...state, ids: state.ids.filter((id) => id !== book.id) });
  }
}

export function removeFromWishlist(bookId: string) {
  const userId = state.userId;
  if (!userId || !isWished(bookId)) return;
  commit({ ...state, ids: state.ids.filter((id) => id !== bookId) });
  supabase
    .from('wishlist')
    .delete()
    .eq('user_id', userId)
    .eq('book_id', bookId)
    .then(({ error }) => {
      if (error) refresh(userId);
    });
}
