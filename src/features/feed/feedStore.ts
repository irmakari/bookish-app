import { useEffect, useSyncExternalStore } from 'react';

import { showToast } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import type { Comment, FeedItem, Friend, PageNote } from '@/data/feed';
import { fetchUnknownBooks, newId } from '@/features/library/libraryStore';
import { currentProfile } from '@/features/profile/profileStore';
import type { ShelfEntry } from '@/features/shelf/layout';
import { timeAgo } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

// Everything between the reader and other readers: who they follow, the
// feed, likes and comments, post-its and the notes friends left in books.
// Read from the account on sign-in and whenever the feed is opened; changes
// show at once and are written in the background. A copy stays on the
// phone so the feed appears before the network answers.

export type PostIt = { id: string; from: string; to: string; bookId: string; text: string; color: string; createdAt: string };
type Reading = { userId: string; bookId: string; status: string };
type NoteRow = { id: string; userId: string; bookId: string; page: number; text: string; createdAt: string };

type State = {
  userId: string | null;
  loaded: boolean;
  people: Record<string, Friend>;
  following: string[];
  followers: string[];
  posts: FeedItem[];
  liked: string[];
  comments: Record<string, Comment[]>;
  hidden: string[];
  postits: PostIt[];
  notes: NoteRow[];
  reading: Reading[];
};

const empty: State = {
  userId: null,
  loaded: false,
  people: {},
  following: [],
  followers: [],
  posts: [],
  liked: [],
  comments: {},
  hidden: [],
  postits: [],
  notes: [],
  reading: [],
};

const cacheKey = (userId: string) => `bookish.social.${userId}`;
const listeners = new Set<() => void>();
let state: State = empty;

function commit(next: State) {
  state = next;
  if (next.userId) {
    try {
      localStorage.setItem(cacheKey(next.userId), JSON.stringify(next));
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

export function useFeedState(): State {
  return useSyncExternalStore(subscribe, () => state);
}

// Writes still on their way; a read waits for them so it does not undo
// what the reader just did.
let pending: Promise<unknown> = Promise.resolve();
let edits = 0;

// A write to the account; on failure the reader is told and the feed is
// read back so the screen matches what was really saved.
function write(label: string, run: PromiseLike<{ error: { message: string } | null }>) {
  edits += 1;
  const done = Promise.resolve(run).then(
    ({ error }) => {
      if (!error) return;
      console.warn(`Not saved: ${label}`, error.message);
      showToast('Kaydedilemedi. İnternetini kontrol et.');
      setTimeout(refreshSocial);
    },
    () => {},
  );
  pending = Promise.all([pending, done]);
}

// --- People ----------------------------------------------------------------

function avatarUrl(path: string | null | undefined): string | undefined {
  return path ? supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl : undefined;
}

export function personFromRow(row: { id: string; name: string | null; handle: string | null; avatar_path?: string | null }): Friend {
  return { id: row.id, name: row.name || row.handle || 'Okur', handle: row.handle ?? '', avatarUri: avatarUrl(row.avatar_path) };
}

// The reader, as the author of posts and comments.
export function me(): Friend {
  const profile = currentProfile();
  return { id: state.userId ?? 'me', name: profile.name || 'Sen', handle: profile.handle, avatarUri: profile.avatarUri };
}

export function isMe(id: string): boolean {
  return id === state.userId || id === 'me';
}

export function isMine(item: FeedItem): boolean {
  return isMe(item.friend.id);
}

export function person(id: string): Friend | undefined {
  return isMe(id) ? me() : state.people[id];
}

export function isFollowing(id: string): boolean {
  return state.following.includes(id);
}

export function followsMe(id: string): boolean {
  return state.followers.includes(id);
}

export function toggleFollow(friend: Friend) {
  const owner = state.userId;
  if (!owner || friend.id === owner) return;
  const people = { ...state.people, [friend.id]: friend };
  if (state.following.includes(friend.id)) {
    commit({ ...state, people, following: state.following.filter((id) => id !== friend.id) });
    write('unfollow', supabase.from('follows').delete().eq('follower', owner).eq('followee', friend.id));
  } else {
    commit({ ...state, people, following: [...state.following, friend.id] });
    // Their notes and reading come in with the next read.
    write('follow', supabase.from('follows').insert({ follower: owner, followee: friend.id }));
    refreshSocial();
  }
}

// Readers whose name or handle matches, for the "Bul" tab.
export async function searchPeople(query: string): Promise<Friend[]> {
  const needle = query.trim().replace(/[%_,()]/g, '');
  let request = supabase.from('profiles').select('id, name, handle, avatar_path').not('handle', 'is', null);
  if (needle) request = request.or(`name.ilike.%${needle}%,handle.ilike.%${needle.replace(/^@/, '')}%`);
  else request = request.order('created_at', { ascending: false });
  const { data, error } = await request.limit(30);
  if (error) throw error;
  return (data ?? []).filter((row) => row.id !== state.userId).map(personFromRow);
}

// Fetches readers not yet known, for the follower and following lists.
export function usePeople(ids: string[]) {
  const missing = ids.filter((id) => !state.people[id]).join(',');
  useEffect(() => {
    if (!missing) return;
    supabase
      .from('profiles')
      .select('id, name, handle, avatar_path')
      .in('id', missing.split(','))
      .then(({ data }) => {
        if (!data?.length) return;
        const people = { ...state.people };
        for (const row of data) people[row.id] = personFromRow(row);
        commit({ ...state, people });
      });
  }, [missing]);
}

// --- Posts -----------------------------------------------------------------

type PostRow = {
  id: string;
  user_id: string;
  kind: string;
  book_id: string | null;
  page: number | null;
  rating: number | null;
  body: string;
  created_at: string;
};

function postFromRow(row: PostRow, friend: Friend, likes: number, comments: number): FeedItem | null {
  const book = row.book_id ? bookById(row.book_id) : undefined;
  if (!book) return null;
  const base = { id: row.id, friend, when: timeAgo(row.created_at), likes, comments };
  switch (row.kind) {
    case 'quote':
      return { ...base, kind: 'quote', book, page: row.page ?? 0, quote: row.body };
    case 'review':
    case 'finished':
      return { ...base, kind: 'finished', book, rating: row.rating ?? 0, review: row.body };
    case 'started':
      return { ...base, kind: 'started', book };
    case 'update':
      return { ...base, kind: 'update', book, page: row.page ?? 0, text: row.body };
    default:
      return null;
  }
}

export function allPosts(current: State): FeedItem[] {
  return current.posts.filter((item) => !current.hidden.includes(item.id));
}

export function postById(id: string): FeedItem | undefined {
  return allPosts(state).find((item) => item.id === id);
}

export function toggleLike(id: string) {
  const owner = state.userId;
  if (!owner) return;
  if (state.liked.includes(id)) {
    commit({ ...state, liked: state.liked.filter((x) => x !== id) });
    write('unlike', supabase.from('post_likes').delete().eq('post_id', id).eq('user_id', owner));
  } else {
    commit({ ...state, liked: [...state.liked, id] });
    write('like', supabase.from('post_likes').insert({ post_id: id, user_id: owner }));
  }
}

export function addComment(postId: string, text: string) {
  const owner = state.userId;
  if (!owner) return;
  const comment: Comment = { id: newId(), friend: me(), text, when: 'şimdi' };
  commit({ ...state, comments: { ...state.comments, [postId]: [...(state.comments[postId] ?? []), comment] } });
  write('comment', supabase.from('comments').insert({ id: comment.id, post_id: postId, user_id: owner, body: text }));
}

export function deleteComment(postId: string, commentId: string) {
  commit({
    ...state,
    comments: { ...state.comments, [postId]: (state.comments[postId] ?? []).filter((c) => c.id !== commentId) },
  });
  write('delete comment', supabase.from('comments').delete().eq('id', commentId));
}

type Draft =
  | { kind: 'quote'; book: Book; page: number; quote: string }
  | { kind: 'review'; book: Book; rating: number; review: string }
  | { kind: 'update'; book: Book; page: number; text: string };

export function publish(draft: Draft): string {
  const id = newId();
  const owner = state.userId;
  const base = { id, friend: me(), when: 'şimdi', likes: 0, comments: 0 };
  const item: FeedItem =
    draft.kind === 'quote'
      ? { ...base, kind: 'quote', book: draft.book, page: draft.page, quote: draft.quote }
      : draft.kind === 'review'
        ? { ...base, kind: 'finished', book: draft.book, rating: draft.rating, review: draft.review }
        : { ...base, kind: 'update', book: draft.book, page: draft.page, text: draft.text };
  commit({ ...state, posts: [item, ...state.posts] });
  if (owner) {
    const row = {
      id,
      user_id: owner,
      kind: draft.kind,
      book_id: draft.book.id,
      page: draft.kind === 'review' ? null : draft.page || null,
      rating: draft.kind === 'review' ? draft.rating || null : null,
      body: draft.kind === 'quote' ? draft.quote : draft.kind === 'review' ? draft.review : draft.text,
    };
    // The book is written first, in case it was added by hand and the
    // catalogue on the server has not seen it.
    write(
      'post',
      supabase
        .from('books')
        .upsert(
          {
            id: draft.book.id,
            title: draft.book.title,
            author: draft.book.author,
            pages: draft.book.pages,
            format: draft.book.format,
            spine: draft.book.spine,
            ink: draft.book.ink,
            spine_style: draft.book.spineStyle,
            year: draft.book.year || null,
            publisher: draft.book.publisher || null,
            moods: draft.book.moods ?? [],
            created_by: owner,
          },
          { onConflict: 'id', ignoreDuplicates: true },
        )
        .then(() => supabase.from('posts').insert(row)),
    );
  }
  return id;
}

export function deletePost(id: string) {
  commit({ ...state, posts: state.posts.filter((item) => item.id !== id) });
  write('delete post', supabase.from('posts').delete().eq('id', id));
}

// Hides a friend's post from this reader's feed.
export function hidePost(id: string) {
  const owner = state.userId;
  if (!owner) return;
  commit({ ...state, hidden: [...state.hidden, id] });
  write('hide post', supabase.from('hidden_posts').insert({ user_id: owner, post_id: id }));
}

// --- Post-its --------------------------------------------------------------

export const postitColors = ['#F7DC7C', '#F4B6C2', '#A9D3E8', '#BFE0A8'];

// One post-it per book per friend: a new one replaces the last.
export function leavePostIt(note: { to: string; bookId: string; text: string; color: string }) {
  const owner = state.userId;
  if (!owner) return;
  const replaced = state.postits.filter((p) => p.from === owner && p.to === note.to && p.bookId === note.bookId);
  const postit: PostIt = { id: newId(), from: owner, createdAt: new Date().toISOString(), ...note };
  commit({ ...state, postits: [...state.postits.filter((p) => !replaced.includes(p)), postit] });
  write(
    'post-it',
    supabase
      .from('postits')
      .delete()
      .in(
        'id',
        replaced.map((p) => p.id),
      )
      .then(() =>
        supabase.from('postits').insert({
          id: postit.id,
          from_user: owner,
          to_user: note.to,
          book_id: note.bookId,
          body: note.text,
          color: note.color,
        }),
      ),
  );
}

// Post-its the reader left on this friend's shelf.
export function postitsLeftFor(friendId: string, current: State = state): PostIt[] {
  return current.postits.filter((p) => p.from === current.userId && p.to === friendId);
}

// The colours of the post-its friends left on each of the reader's books,
// oldest first, for the tabs on their spines.
export function postitColoursByBook(current: State = state): Record<string, string[]> {
  const byBook: Record<string, string[]> = {};
  for (const p of current.postits) {
    if (p.to !== current.userId) continue;
    (byBook[p.bookId] ??= []).push(p.color);
  }
  return byBook;
}

// Post-its friends left on one of the reader's books.
export function postitsOnBook(bookId: string, current: State = state): (PostIt & { friend: Friend })[] {
  return current.postits
    .filter((p) => p.to === current.userId && p.bookId === bookId)
    .map((p) => ({ ...p, friend: current.people[p.from] ?? { id: p.from, name: 'Bir okur', handle: '' } }));
}

// --- Friends' notes and reading ---------------------------------------------

// Notes the people the reader follows wrote in this book, by page.
export function friendNotesFor(bookId: string, current: State = state): PageNote[] {
  return current.notes
    .filter((note) => note.bookId === bookId && current.following.includes(note.userId))
    .map((note) => ({
      id: note.id,
      friend: current.people[note.userId] ?? { id: note.userId, name: 'Bir okur', handle: '' },
      bookId: note.bookId,
      page: note.page,
      text: note.text,
      when: timeAgo(note.createdAt),
    }))
    .sort((a, b) => a.page - b.page);
}

// The people the reader follows who are reading this book now.
export function friendsReading(bookId: string, current: State = state): Friend[] {
  return current.reading
    .filter((row) => row.bookId === bookId && row.status === 'reading' && current.following.includes(row.userId))
    .map((row) => current.people[row.userId])
    .filter((friend): friend is Friend => !!friend);
}

// Whether this person is reading this book now, as far as the feed knows.
export function isReading(userId: string, bookId: string, current: State = state): boolean {
  return current.reading.some((row) => row.userId === userId && row.bookId === bookId && row.status === 'reading');
}

// The books this person is reading now, as far as the feed knows.
export function readingNow(userId: string, current: State = state): Book[] {
  return current.reading
    .filter((row) => row.userId === userId && row.status === 'reading')
    .map((row) => bookById(row.bookId))
    .filter((book): book is Book => !!book);
}

// What the people the reader follows are reading now, most shared first.
export function readingWithFriends(current: State = state): { book: Book; readers: Friend[] }[] {
  const byBook = new Map<string, Friend[]>();
  for (const row of current.reading) {
    const friend = current.people[row.userId];
    if (row.status !== 'reading' || !friend || !current.following.includes(row.userId)) continue;
    byBook.set(row.bookId, [...(byBook.get(row.bookId) ?? []), friend]);
  }
  return [...byBook.entries()]
    .map(([id, readers]) => ({ book: bookById(id), readers }))
    .filter((entry): entry is { book: Book; readers: Friend[] } => !!entry.book)
    .sort((a, b) => b.readers.length - a.readers.length)
    .slice(0, 6);
}

// --- A friend's shelf --------------------------------------------------------

// `followed` says whether the reader was among the followers when counted.
export type FriendShelf = {
  friend: Friend;
  bio: string;
  entries: ShelfEntry[];
  books: number;
  followers: number;
  followed: boolean;
  // The books they are reading now.
  reading: Book[];
};

export async function fetchFriendShelf(id: string): Promise<FriendShelf | null> {
  const [profileRes, shelfRes, booksRes, followersRes, readingRes] = await Promise.all([
    supabase.from('profiles').select('id, name, handle, avatar_path, bio').eq('id', id).maybeSingle(),
    supabase.from('shelf_layouts').select('entries').eq('user_id', id).maybeSingle(),
    supabase.from('user_books').select('book_id', { count: 'exact', head: true }).eq('user_id', id),
    supabase.from('follows').select('follower', { count: 'exact', head: true }).eq('followee', id),
    supabase.from('user_books').select('book_id').eq('user_id', id).eq('status', 'reading'),
  ]);
  if (profileRes.error) throw profileRes.error;
  if (!profileRes.data) return null;
  const entries = (shelfRes.data?.entries ?? []) as ShelfEntry[];
  const readingIds = (readingRes.data ?? []).map((row) => row.book_id as string);
  await fetchUnknownBooks([
    ...entries.flatMap((entry) => (typeof entry === 'string' ? [entry] : 'stack' in entry ? entry.stack : [])),
    ...readingIds,
  ]);
  const friend = personFromRow(profileRes.data);
  // Kept with the feed's, so the feed and lists agree with this page.
  const reading = [
    ...state.reading.filter((row) => row.userId !== id),
    ...readingIds.map((bookId) => ({ userId: id, bookId, status: 'reading' })),
  ];
  commit({ ...state, people: { ...state.people, [id]: friend }, reading });
  return {
    friend,
    bio: profileRes.data.bio ?? '',
    entries,
    books: booksRes.count ?? 0,
    followers: followersRes.count ?? 0,
    followed: state.following.includes(id),
    reading: readingIds.map((bookId) => bookById(bookId)).filter((book): book is Book => !!book),
  };
}

// --- Loading ---------------------------------------------------------------

async function fetchSocial(userId: string): Promise<State> {
  const [followingRes, followersRes, hiddenRes, postitsRes] = await Promise.all([
    supabase.from('follows').select('followee').eq('follower', userId),
    supabase.from('follows').select('follower').eq('followee', userId),
    supabase.from('hidden_posts').select('post_id').eq('user_id', userId),
    supabase.from('postits').select('*').order('created_at'),
  ]);
  const failed = [followingRes, followersRes, hiddenRes, postitsRes].find((r) => r.error);
  if (failed?.error) throw failed.error;

  const following = (followingRes.data ?? []).map((r) => r.followee as string);
  const followers = (followersRes.data ?? []).map((r) => r.follower as string);

  const [postsRes, notesRes] = await Promise.all([
    // Everyone's latest posts; the feed can narrow them to who the reader follows.
    supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(100),
    following.length
      ? supabase.from('notes').select('id, user_id, book_id, page, body, created_at').in('user_id', following).limit(1000)
      : Promise.resolve({ data: [], error: null }),
  ]);
  const failedToo = [postsRes, notesRes].find((r) => r.error);
  if (failedToo?.error) throw failedToo.error;

  const posts = (postsRes.data ?? []) as PostRow[];
  const postIds = posts.map((p) => p.id);
  // What the people followed, and everyone in the feed, are reading now.
  const readers = [...new Set([...following, ...posts.map((p) => p.user_id)])].filter((id) => id !== userId);
  const [likesRes, commentsRes, readingRes] = await Promise.all([
    postIds.length
      ? supabase.from('post_likes').select('post_id, user_id').in('post_id', postIds)
      : Promise.resolve({ data: [], error: null }),
    postIds.length
      ? supabase.from('comments').select('*').in('post_id', postIds).order('created_at')
      : Promise.resolve({ data: [], error: null }),
    readers.length
      ? supabase.from('user_books').select('user_id, book_id, status').in('user_id', readers).eq('status', 'reading')
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (readingRes.error) throw readingRes.error;

  const postits: PostIt[] = (postitsRes.data ?? []).map((row) => ({
    id: row.id,
    from: row.from_user,
    to: row.to_user,
    bookId: row.book_id,
    text: row.body,
    color: row.color,
    createdAt: row.created_at,
  }));
  const notes: NoteRow[] = (notesRes.data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    bookId: row.book_id,
    page: row.page,
    text: row.body,
    createdAt: row.created_at,
  }));
  const reading: Reading[] = (readingRes.data ?? []).map((row) => ({ userId: row.user_id, bookId: row.book_id, status: row.status }));

  // Everyone mentioned, by name, and every book, by title.
  const ids = new Set<string>([
    ...following,
    ...followers,
    ...posts.map((p) => p.user_id),
    ...(commentsRes.data ?? []).map((c) => c.user_id as string),
    ...postits.flatMap((p) => [p.from, p.to]),
  ]);
  ids.delete(userId);
  const peopleRes = ids.size
    ? await supabase.from('profiles').select('id, name, handle, avatar_path').in('id', [...ids])
    : { data: [] };
  const people: Record<string, Friend> = {};
  for (const row of peopleRes.data ?? []) people[row.id] = personFromRow(row);
  await fetchUnknownBooks([
    ...posts.map((p) => p.book_id ?? ''),
    ...postits.map((p) => p.bookId),
    ...reading.map((r) => r.bookId),
  ]);

  const self = me();
  const who = (id: string): Friend => (id === userId ? self : people[id] ?? { id, name: 'Bir okur', handle: '' });
  const likeCount: Record<string, number> = {};
  const liked: string[] = [];
  for (const like of likesRes.data ?? []) {
    if (like.user_id === userId) liked.push(like.post_id);
    else likeCount[like.post_id] = (likeCount[like.post_id] ?? 0) + 1;
  }
  const comments: Record<string, Comment[]> = {};
  for (const row of commentsRes.data ?? []) {
    (comments[row.post_id] ??= []).push({ id: row.id, friend: who(row.user_id), text: row.body, when: timeAgo(row.created_at) });
  }

  const items: FeedItem[] = [];
  for (const row of posts) {
    const item = postFromRow(row, who(row.user_id), likeCount[row.id] ?? 0, comments[row.id]?.length ?? 0);
    if (item) items.push(item);
  }
  // Post-its left on the reader's books show in the feed too.
  for (const p of postits) {
    const book = bookById(p.bookId);
    if (p.to !== userId || !book) continue;
    items.push({ kind: 'postit', id: p.id, friend: who(p.from), book, note: p.text, when: timeAgo(p.createdAt) });
  }
  const order = new Map<string, string>([
    ...posts.map((p) => [p.id, p.created_at] as const),
    ...postits.map((p) => [p.id, p.createdAt] as const),
  ]);
  items.sort((a, b) => (order.get(b.id) ?? '').localeCompare(order.get(a.id) ?? ''));

  return {
    userId,
    loaded: true,
    people,
    following,
    followers,
    posts: items,
    liked,
    comments,
    hidden: (hiddenRes.data ?? []).map((r) => r.post_id as string),
    postits,
    notes,
    reading,
  };
}

let loading: Promise<void> | null = null;

// Reads everything again from the account, e.g. when the feed is opened.
export function refreshSocial(): Promise<void> {
  const owner = state.userId;
  if (!owner) return Promise.resolve();
  if (loading) return loading;
  // Read again if the reader changed something while this read was out.
  const read = async (): Promise<State> => {
    await pending;
    const before = edits;
    const fresh = await fetchSocial(owner);
    return edits === before ? fresh : read();
  };
  loading = read()
    .then((fresh) => {
      if (state.userId === owner) commit(fresh);
    })
    .catch((error: Error) => {
      console.warn('Feed not loaded', error.message);
      if (state.userId === owner) commit({ ...state, loaded: true });
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

// Swaps in the signed-in reader's people and feed: the phone's copy first,
// then the account's.
export function useSocialSync(userId: string | null) {
  useEffect(() => {
    if (!userId) {
      commit(empty);
      return;
    }
    try {
      const cached = localStorage.getItem(cacheKey(userId));
      commit(cached ? { ...(JSON.parse(cached) as State), userId, loaded: false } : { ...empty, userId });
    } catch {
      commit({ ...empty, userId });
    }
    refreshSocial();
  }, [userId]);
}
