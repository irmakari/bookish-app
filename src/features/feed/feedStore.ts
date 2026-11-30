import { useSyncExternalStore } from 'react';

import type { Book } from '@/data/books';
import { type Comment, feed, type FeedItem, type Friend, seedComments } from '@/data/feed';
import { newId } from '@/features/library/libraryStore';
import { currentProfile } from '@/features/profile/profileStore';

// The feed as the reader sees it: friends' posts plus their own, with what
// they liked and what was said under each post. Kept on the device.
type State = {
  mine: FeedItem[];
  liked: string[];
  saved: string[];
  comments: Record<string, Comment[]>;
  hidden: string[];
};

const KEY = 'bookish.feed.v1';
const listeners = new Set<() => void>();

function load(): State {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return JSON.parse(saved) as State;
  } catch {
    // Fall through to a fresh feed.
  }
  return { mine: [], liked: [], saved: [], comments: seedComments, hidden: [] };
}

let state = load();

function commit(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Still applied for this session.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useFeedState(): State {
  return useSyncExternalStore(subscribe, () => state);
}

// The reader, as an author of posts and comments.
export function me(): Friend {
  const profile = currentProfile();
  return { id: 'me', name: profile.name, handle: profile.handle };
}

export function isMine(item: FeedItem): boolean {
  return item.friend.id === 'me';
}

export function allPosts(current: State): FeedItem[] {
  return [...current.mine, ...feed].filter((item) => !current.hidden.includes(item.id));
}

export function postById(id: string): FeedItem | undefined {
  return allPosts(state).find((item) => item.id === id);
}

export function toggleLike(id: string) {
  const liked = state.liked.includes(id) ? state.liked.filter((x) => x !== id) : [...state.liked, id];
  commit({ ...state, liked });
}

export function toggleSaved(id: string) {
  const saved = state.saved.includes(id) ? state.saved.filter((x) => x !== id) : [...state.saved, id];
  commit({ ...state, saved });
}

export function addComment(postId: string, text: string) {
  const comment: Comment = { id: newId('comment'), friend: me(), text, when: 'şimdi' };
  commit({ ...state, comments: { ...state.comments, [postId]: [...(state.comments[postId] ?? []), comment] } });
}

export function deleteComment(postId: string, commentId: string) {
  commit({
    ...state,
    comments: { ...state.comments, [postId]: (state.comments[postId] ?? []).filter((c) => c.id !== commentId) },
  });
}

type Draft =
  | { kind: 'quote'; book: Book; page: number; quote: string }
  | { kind: 'review'; book: Book; rating: number; review: string }
  | { kind: 'update'; book: Book; page: number; text: string };

export function publish(draft: Draft): string {
  const id = newId('post');
  const base = { id, friend: me(), when: 'şimdi', likes: 0, comments: 0 };
  const item: FeedItem =
    draft.kind === 'quote'
      ? { ...base, kind: 'quote', book: draft.book, page: draft.page, quote: draft.quote }
      : draft.kind === 'review'
        ? { ...base, kind: 'finished', book: draft.book, rating: draft.rating, review: draft.review }
        : { ...base, kind: 'update', book: draft.book, page: draft.page, text: draft.text };
  commit({ ...state, mine: [item, ...state.mine] });
  return id;
}

export function deletePost(id: string) {
  commit({ ...state, mine: state.mine.filter((item) => item.id !== id) });
}

// Hides a friend's post from this reader's feed.
export function hidePost(id: string) {
  commit({ ...state, hidden: [...state.hidden, id] });
}

export function resetFeed() {
  commit({ mine: [], liked: [], saved: [], comments: seedComments, hidden: [] });
}
