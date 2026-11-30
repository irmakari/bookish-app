import { useSyncExternalStore } from 'react';

// Post-its the reader has left on friends' shelves, kept on the device.
export type PostIt = { friendId: string; bookId: string; text: string; color: string };

const KEY = 'bookish.postits.v1';
const listeners = new Set<() => void>();

function load(): PostIt[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as PostIt[];
  } catch {
    return [];
  }
}

let postits = load();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function leavePostIt(note: PostIt) {
  postits = [...postits.filter((p) => !(p.friendId === note.friendId && p.bookId === note.bookId)), note];
  try {
    localStorage.setItem(KEY, JSON.stringify(postits));
  } catch {
    // Still left for this session.
  }
  listeners.forEach((listener) => listener());
}

export function usePostIts(friendId: string): PostIt[] {
  const all = useSyncExternalStore(subscribe, () => postits);
  return all.filter((note) => note.friendId === friendId);
}

export const postitColors = ['#F7DC7C', '#F4B6C2', '#A9D3E8', '#BFE0A8'];

export function resetPostIts() {
  postits = [];
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing kept to remove.
  }
  listeners.forEach((listener) => listener());
}
