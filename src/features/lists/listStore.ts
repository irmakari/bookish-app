import { useEffect, useSyncExternalStore } from 'react';

import type { Book } from '@/data/books';
import { fetchUnknownBooks, newId, saveToCatalogue } from '@/features/library/libraryStore';
import type { LibraryVisibility } from '@/features/profile/profileStore';
import { supabase } from '@/lib/supabase';
import { localized } from '@/i18n';

// Reading lists: named runs of books a reader keeps, each shown as a glass
// ledge of covers, with an optional note on why a book is there. Who sees
// a list is the owner's choice (everyone, friends, only them); the server
// holds to it. The reader's own lists are read on sign-in and kept on the
// phone; other readers' lists are read when their page opens.

export type ListColor = 'oak' | 'forest' | 'brass' | 'ink';
export type ListItem = { bookId: string; note: string; position: number };
export type ReadingList = {
  id: string;
  owner: string;
  title: string;
  about: string;
  color: ListColor;
  visibility: LibraryVisibility;
  items: ListItem[];
};

type State = {
  userId: string | null;
  loaded: boolean;
  mine: ReadingList[];
  // Other readers' lists the reader may see, by owner.
  others: Record<string, ReadingList[]>;
};

const empty: State = { userId: null, loaded: false, mine: [], others: {} };

export const listColors: ListColor[] = ['oak', 'forest', 'brass', 'ink'];
export const listColorLabel: Record<ListColor, string> = localized((strings) => strings.lists.colours);

const cacheKey = (userId: string) => `bookish.lists.${userId}`;
const listeners = new Set<() => void>();
let state: State = empty;

function commit(next: State) {
  state = next;
  if (next.userId) {
    try {
      localStorage.setItem(cacheKey(next.userId), JSON.stringify({ ...next, others: {} }));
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

export function useLists(): State {
  return useSyncExternalStore(subscribe, () => state);
}

export function listById(id: string, current: State = state): ReadingList | undefined {
  return current.mine.find((list) => list.id === id) ?? Object.values(current.others).flat().find((list) => list.id === id);
}

export function isMyList(list: ReadingList, current: State = state): boolean {
  return list.owner === current.userId;
}

// --- Loading -----------------------------------------------------------------

type ListRow = {
  id: string;
  owner: string;
  title: string;
  about: string;
  color: ListColor;
  visibility: LibraryVisibility;
  list_items: { book_id: string; note: string; position: number }[];
};

const select = 'id, owner, title, about, color, visibility, list_items(book_id, note, position)';

function fromRow(row: ListRow): ReadingList {
  return {
    id: row.id,
    owner: row.owner,
    title: row.title,
    about: row.about,
    color: row.color,
    visibility: row.visibility,
    items: row.list_items
      .map((item) => ({ bookId: item.book_id, note: item.note, position: item.position }))
      .sort((a, b) => a.position - b.position),
  };
}

async function fetchListsOf(owner: string): Promise<ReadingList[]> {
  const { data, error } = await supabase.from('lists').select(select).eq('owner', owner).order('created_at');
  if (error) throw error;
  const lists = ((data ?? []) as ListRow[]).map(fromRow);
  await fetchUnknownBooks(lists.flatMap((list) => list.items.map((item) => item.bookId)));
  return lists;
}

let loading: Promise<void> | null = null;

export function refreshLists(): Promise<void> {
  const owner = state.userId;
  if (!owner) return Promise.resolve();
  if (loading) return loading;
  loading = fetchListsOf(owner)
    .then((mine) => {
      if (state.userId === owner) commit({ ...state, loaded: true, mine });
    })
    .catch((error: Error) => {
      console.warn('Lists not loaded', error.message);
      if (state.userId === owner) commit({ ...state, loaded: true });
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

// Another reader's lists, as far as they let the reader see them.
export async function refreshListsOf(owner: string) {
  try {
    const lists = await fetchListsOf(owner);
    commit({ ...state, others: { ...state.others, [owner]: lists } });
  } catch (error) {
    console.warn('Their lists not loaded', (error as Error).message);
  }
}

export function listsOf(owner: string, current: State = state): ReadingList[] {
  return current.others[owner] ?? [];
}

// Swaps in the signed-in reader's lists: the phone's copy first, then the account's.
export function useListSync(userId: string | null) {
  useEffect(() => {
    if (!userId) {
      commit(empty);
      return;
    }
    try {
      const cached = localStorage.getItem(cacheKey(userId));
      commit(cached ? { ...empty, ...(JSON.parse(cached) as State), userId, loaded: false } : { ...empty, userId });
    } catch {
      commit({ ...empty, userId });
    }
    refreshLists();
  }, [userId]);
}

// --- Changes -----------------------------------------------------------------
// Each change shows at once; a refused write is said by the caller and the
// lists are read again so the screen matches what was saved.

function replace(list: ReadingList) {
  commit({ ...state, mine: state.mine.map((each) => (each.id === list.id ? list : each)) });
}

async function settle(run: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await run;
  if (error) {
    console.warn('List not saved', error.message);
    await refreshLists();
    throw new Error(error.message);
  }
}

export async function createList(draft: { title: string; about: string; color: ListColor; visibility: LibraryVisibility }) {
  const owner = state.userId;
  if (!owner) throw new Error('Not signed in');
  const list: ReadingList = { id: newId(), owner, items: [], ...draft, title: draft.title.trim(), about: draft.about.trim() };
  commit({ ...state, mine: [...state.mine, list] });
  await settle(
    supabase.from('lists').insert({
      id: list.id,
      owner,
      title: list.title,
      about: list.about,
      color: list.color,
      visibility: list.visibility,
    }),
  );
  return list.id;
}

export async function updateList(
  id: string,
  change: Partial<Pick<ReadingList, 'title' | 'about' | 'color' | 'visibility'>>,
) {
  const list = state.mine.find((each) => each.id === id);
  if (!list) return;
  const next = { ...list, ...change };
  replace(next);
  await settle(
    supabase
      .from('lists')
      .update({ title: next.title.trim(), about: next.about.trim(), color: next.color, visibility: next.visibility })
      .eq('id', id),
  );
}

export async function deleteList(id: string) {
  commit({ ...state, mine: state.mine.filter((list) => list.id !== id) });
  await settle(supabase.from('lists').delete().eq('id', id));
}

export async function addToList(id: string, book: Book, note = '') {
  const list = state.mine.find((each) => each.id === id);
  if (!list || list.items.some((item) => item.bookId === book.id)) return;
  const position = list.items.length ? Math.max(...list.items.map((item) => item.position)) + 1 : 0;
  replace({ ...list, items: [...list.items, { bookId: book.id, note: note.trim(), position }] });
  // A book found online goes into the catalogue first, for the list to point at.
  try {
    await saveToCatalogue(book);
  } catch (error) {
    await refreshLists();
    throw error;
  }
  await settle(supabase.from('list_items').insert({ list_id: id, book_id: book.id, note: note.trim(), position }));
}

export async function removeFromList(id: string, bookId: string) {
  const list = state.mine.find((each) => each.id === id);
  if (!list) return;
  replace({ ...list, items: list.items.filter((item) => item.bookId !== bookId) });
  await settle(supabase.from('list_items').delete().eq('list_id', id).eq('book_id', bookId));
}

export async function setListNote(id: string, bookId: string, note: string) {
  const list = state.mine.find((each) => each.id === id);
  if (!list) return;
  replace({ ...list, items: list.items.map((item) => (item.bookId === bookId ? { ...item, note: note.trim() } : item)) });
  await settle(supabase.from('list_items').update({ note: note.trim() }).eq('list_id', id).eq('book_id', bookId));
}
