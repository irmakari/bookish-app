import { useEffect, useSyncExternalStore } from 'react';

import { showToast } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import type { Comment, FeedItem, Friend, PageNote } from '@/data/feed';
import { ensureInCatalogue, entryOf, fetchUnknownBooks, newId } from '@/features/library/libraryStore';
import { fetchPlanners, noteUnshared, plannerById } from '@/features/planner/plannerStore';
import { everyRow } from '@/lib/everyRow';
import { currentProfile, type LibraryVisibility } from '@/features/profile/profileStore';
import type { ShelfEntry } from '@/features/shelf/layout';
import { timeAgo } from '@/lib/dates';
import { flushPush } from '@/features/notifications/push';
import { isSuspendedError, suspendedOr } from '@/features/safety/suspension';
import { dropById, idToSend, putById, type Unsent } from '@/lib/optimistic';
import { supabase } from '@/lib/supabase';
import { track } from '@/lib/track';
import { t } from '@/i18n';

// Everything between the reader and other readers: who they follow, the
// feed, likes and comments, post-its and the notes friends left in books.
// Read from the account on sign-in and whenever the feed is opened; changes
// show at once and are written in the background. A copy stays on the
// phone so the feed appears before the network answers.

export type PostIt = { id: string; from: string; to: string; bookId: string; text: string; color: string; createdAt: string };
type Reading = { userId: string; bookId: string; status: string };
type NoteRow = { id: string; userId: string; bookId: string; page: number; text: string; createdAt: string; shared?: boolean };
// A friend's shared note further on than the reader: who wrote it and on
// which page, never its words.
type Locked = { userId: string; page: number };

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
  // Locked notes by book, asked for when a book's notes are shown.
  locked: Record<string, Locked[]>;
  reading: Reading[];
  // People the reader blocked. Their posts, comments, post-its, notes and
  // shelf are kept out of everything here, and the database keeps them out
  // too (docs/taslak/engelleme_ve_sikayet.sql).
  blocked: string[];
  // When each post and post-it in the feed was written, to keep the feed in
  // order as older posts are added under it.
  times: Record<string, string>;
  // Posts read for one reader's page (their "Gönderiler"), kept apart from
  // the feed so its pages of older posts stay in step. Opening, liking,
  // editing and commenting work on them as on the feed's.
  elsewhere: FeedItem[];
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
  locked: {},
  reading: [],
  blocked: [],
  times: {},
  elsewhere: [],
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
// `explain` may say why in the reader's words, for refusals that are not
// the network's fault.
type WriteError = { message: string; code?: string };
// Resolves to whether the server took the change.
function write(
  label: string,
  run: PromiseLike<{ error: WriteError | null }>,
  explain?: (error: WriteError) => string | undefined,
): Promise<boolean> {
  edits += 1;
  const done = Promise.resolve(run).then(
    ({ error }) => {
      if (!error) return true;
      console.warn(`Not saved: ${label}`, error.message);
      showToast(explain?.(error) ?? suspendedOr(error, t().social.saveFailed));
      setTimeout(refreshSocial);
      return false;
    },
    () => false,
  );
  pending = Promise.all([pending, done]);
  return done;
}

// A change the database may refuse without an error: row level security
// lets an update or delete through on no rows at all. Asking for the rows
// back tells the two apart, so the reader hears it was not saved.
function touched(run: PromiseLike<{ data: unknown[] | null; error: WriteError | null }>) {
  return Promise.resolve(run).then(({ data, error }) => ({
    error: error ?? (data?.length ? null : { message: 'no rows changed' }),
  }));
}

// --- People ----------------------------------------------------------------

function avatarUrl(path: string | null | undefined): string | undefined {
  return path ? supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl : undefined;
}

export function personFromRow(row: { id: string; name: string | null; handle: string | null; avatar_path?: string | null }): Friend {
  return { id: row.id, name: row.name || row.handle || t().common.reader, handle: row.handle ?? '', avatarUri: avatarUrl(row.avatar_path) };
}

// The reader, as the author of posts and comments.
export function me(): Friend {
  const profile = currentProfile();
  return { id: state.userId ?? 'me', name: profile.name || t().common.you, handle: profile.handle, avatarUri: profile.avatarUri };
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

// Friends follow each other. Only they read each other's shared notes,
// leave each other post-its and, by default, see each other's shelves.
export function isFriend(id: string, current: State = state): boolean {
  return current.following.includes(id) && current.followers.includes(id);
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
  // Not the reader, nor anyone they blocked.
  return (data ?? []).filter((row) => row.id !== state.userId && !isBlocked(row.id, state)).map(personFromRow);
}

// Who to show on "Bul" before anything is typed, most likely known first:
// people who follow the reader and are not followed back; people the
// reader's follows follow, by how many of them do; then whoever joined last.
// Nobody already followed, blocked, or shown twice.
export type Suggestions = {
  followBack: Friend[];
  mutual: { friend: Friend; via: Friend[] }[];
  newcomers: Friend[];
};

const MUTUAL = 10;
const NEWCOMERS = 20;

export async function suggestPeople(): Promise<Suggestions> {
  const owner = state.userId;
  if (!owner) return { followBack: [], mutual: [], newcomers: [] };
  const taken = new Set([owner, ...state.following, ...state.blocked]);
  const followBackIds = state.followers.filter((id) => !taken.has(id));
  for (const id of followBackIds) taken.add(id);
  const profile = 'id, name, handle, avatar_path';
  const [viaRes, newRes] = await Promise.all([
    state.following.length
      ? supabase.from('follows').select('follower, followee').in('follower', state.following).limit(1000)
      : Promise.resolve({ data: [] as { follower: string; followee: string }[], error: null }),
    supabase
      .from('profiles')
      .select(profile)
      .not('handle', 'is', null)
      .order('created_at', { ascending: false })
      .limit(NEWCOMERS + taken.size),
  ]);
  if (viaRes.error) throw viaRes.error;
  if (newRes.error) throw newRes.error;

  // Who of the reader's follows follows each candidate.
  const via = new Map<string, string[]>();
  for (const row of viaRes.data ?? []) {
    if (taken.has(row.followee)) continue;
    via.set(row.followee, [...(via.get(row.followee) ?? []), row.follower]);
  }
  const mutualIds = [...via.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, MUTUAL)
    .map(([id]) => id);
  const unknown = [...followBackIds, ...mutualIds].filter((id) => !state.people[id]);
  const knownRes = unknown.length
    ? await supabase.from('profiles').select(profile).not('handle', 'is', null).in('id', unknown)
    : { data: [] };
  const people: Record<string, Friend> = { ...state.people };
  for (const row of knownRes.data ?? []) people[row.id] = personFromRow(row);
  const found = (ids: string[]) => ids.map((id) => people[id]).filter((friend): friend is Friend => !!friend?.handle);

  const followBack = found(followBackIds);
  const mutual = found(mutualIds).map((friend) => ({ friend, via: found(via.get(friend.id) ?? []) }));
  for (const friend of mutual) taken.add(friend.friend.id);
  const newcomers = (newRes.data ?? [])
    .filter((row) => !taken.has(row.id))
    .slice(0, NEWCOMERS)
    .map(personFromRow);
  return { followBack, mutual, newcomers };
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
  // Missing until the editing migration is in (docs/taslak/gonderi_duzenleme.sql).
  edited_at?: string | null;
  // Set on a shared planner's post (20261207020000_ajanda.sql).
  planner_id?: string | null;
  // A quote card's own colour and a review's spoiler mark
  // (20261207040000_dusunce_ve_yanitlar.sql).
  color?: string | null;
  spoiler?: boolean | null;
};

// The planners behind shared intro page posts, to fetch with them.
const plannerIds = (rows: PostRow[]) => rows.flatMap((row) => (row.planner_id ? [row.planner_id] : []));

function postFromRow(row: PostRow, friend: Friend, likes: number, comments: number): FeedItem | null {
  const base = { id: row.id, friend, when: timeAgo(row.created_at), likes, comments, edited: !!row.edited_at };
  if (row.kind === 'planner') {
    const planner = row.planner_id ? plannerById(row.planner_id) : undefined;
    return planner?.spreadUri ? { ...base, kind: 'planner', planner } : null;
  }
  const book = row.book_id ? bookById(row.book_id) : undefined;
  // A thought needs no book; one about a book not known here is left out.
  if (row.kind === 'thought') return row.book_id && !book ? null : { ...base, kind: 'thought', book, text: row.body };
  if (!book) return null;
  switch (row.kind) {
    case 'quote':
      return { ...base, kind: 'quote', book, page: row.page ?? 0, quote: row.body, color: row.color ?? undefined };
    case 'review':
    case 'finished':
      return { ...base, kind: 'finished', book, rating: row.rating ?? 0, review: row.body, spoiler: !!row.spoiler };
    case 'started':
      return { ...base, kind: 'started', book };
    case 'update':
      return { ...base, kind: 'update', book, page: row.page ?? 0, text: row.body };
    default:
      return null;
  }
}

type CommentRow = {
  id: string;
  post_id: string;
  user_id: string;
  body: string;
  created_at: string;
  edited_at?: string | null;
  parent_id?: string | null;
  comment_likes?: { user_id: string }[];
};

// `likes` counts everyone else's; the reader's own is `liked`, as on posts.
function commentFromRow(row: CommentRow, friend: Friend, owner: string, blocked: string[]): Comment {
  const likes = row.comment_likes ?? [];
  return {
    id: row.id,
    friend,
    text: row.body,
    when: timeAgo(row.created_at),
    edited: !!row.edited_at,
    parentId: row.parent_id ?? undefined,
    likes: likes.filter((like) => like.user_id !== owner && !blocked.includes(like.user_id)).length,
    liked: likes.some((like) => like.user_id === owner),
  };
}

// The comments under these posts, oldest first, with who liked them. Until
// the comment likes are in the database, without them.
async function selectComments(postIds: string[]) {
  const withLikes = await supabase
    .from('comments')
    .select('*, comment_likes(user_id)')
    .in('post_id', postIds)
    .order('created_at');
  if (!withLikes.error) return withLikes;
  return supabase.from('comments').select('*').in('post_id', postIds).order('created_at');
}

export function allPosts(current: State): FeedItem[] {
  return current.posts.filter((item) => !current.hidden.includes(item.id));
}

// A post from the feed or from a reader's page, unless hidden.
export function findPost(current: State, id: string): FeedItem | undefined {
  if (current.hidden.includes(id)) return undefined;
  return current.posts.find((item) => item.id === id) ?? current.elsewhere.find((item) => item.id === id);
}

export function postById(id: string): FeedItem | undefined {
  return findPost(state, id);
}

// Whether the reader can change a post after sharing it: their own words,
// not the posts the app wrote for them (started a book, added to the shelf).
export function canEdit(item: FeedItem): boolean {
  return isMine(item) && (item.kind === 'quote' || item.kind === 'update' || item.kind === 'finished' || item.kind === 'thought');
}

type Changes = { text: string; page?: number; rating?: number; color?: string; spoiler?: boolean };

function changed(item: FeedItem, changes: Changes): FeedItem {
  switch (item.kind) {
    case 'quote':
      return { ...item, quote: changes.text, page: changes.page ?? item.page, color: changes.color, edited: true };
    case 'update':
      return { ...item, text: changes.text, page: changes.page ?? item.page, edited: true };
    case 'thought':
      return { ...item, text: changes.text, edited: true };
    case 'finished':
      return {
        ...item,
        review: changes.text,
        rating: changes.rating ?? item.rating,
        spoiler: changes.spoiler ?? item.spoiler,
        edited: true,
      };
    default:
      return item;
  }
}

// Saves the reader's changes to one of their posts. The book and the kind of
// post stay as they were.
export function editPost(id: string, changes: Changes) {
  const item = findPost(state, id);
  if (!item || !canEdit(item)) return;
  const swap = (list: FeedItem[]) => list.map((post) => (post.id === id ? changed(post, changes) : post));
  commit({ ...state, posts: swap(state.posts), elsewhere: swap(state.elsewhere) });
  const row =
    item.kind === 'finished'
      ? { body: changes.text, rating: changes.rating || null, spoiler: !!changes.spoiler }
      : item.kind === 'thought'
        ? { body: changes.text }
        : item.kind === 'quote'
          ? { body: changes.text, page: changes.page || null, color: changes.color ?? null }
          : { body: changes.text, page: changes.page || null };
  write('edit post', touched(supabase.from('posts').update(row).eq('id', id).select('id')));
}

export function editComment(postId: string, commentId: string, text: string) {
  commit({
    ...state,
    comments: {
      ...state.comments,
      [postId]: (state.comments[postId] ?? []).map((c) => (c.id === commentId ? { ...c, text, edited: true } : c)),
    },
  });
  write('edit comment', touched(supabase.from('comments').update({ body: text }).eq('id', commentId).select('id')));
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

// The last comment not saved (optimistic.ts, Unsent).
let unsentComment: Unsent | null = null;

// `parentId`: the comment this answers, itself never an answer.
// Resolves to whether the server took the comment.
export function addComment(postId: string, text: string, parentId?: string): Promise<boolean> {
  const owner = state.userId;
  if (!owner) return Promise.resolve(false);
  // The account is part of the place: another reader's words never take this id.
  const place = `${owner}/${postId}/${parentId ?? ''}`;
  const id = idToSend(unsentComment, place, text, newId);
  unsentComment = null;
  const comment: Comment = { id, friend: me(), text, when: t().time.now, parentId, likes: 0, liked: false };
  commit({ ...state, comments: putById(state.comments, postId, comment) });
  return write(
    'comment',
    supabase
      .from('comments')
      .upsert(
        { id, post_id: postId, user_id: owner, body: text, ...(parentId ? { parent_id: parentId } : {}) },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
  ).then((saved) => {
    // Not saved: the words go back to the field (post/[id].tsx), so the
    // comment leaves the list rather than show twice when sent again.
    if (!saved && state.userId === owner) {
      commit({ ...state, comments: dropById(state.comments, postId, id) });
      unsentComment = { place, text, id };
    }
    return saved;
  });
}

export function toggleCommentLike(postId: string, commentId: string) {
  const owner = state.userId;
  const comment = state.comments[postId]?.find((c) => c.id === commentId);
  if (!owner || !comment) return;
  commit({
    ...state,
    comments: {
      ...state.comments,
      [postId]: state.comments[postId].map((c) => (c.id === commentId ? { ...c, liked: !c.liked } : c)),
    },
  });
  if (comment.liked) {
    write('unlike comment', supabase.from('comment_likes').delete().eq('comment_id', commentId).eq('user_id', owner));
  } else {
    write('like comment', supabase.from('comment_likes').insert({ comment_id: commentId, user_id: owner }));
  }
}

// A comment goes with its answers, as on the server.
export function deleteComment(postId: string, commentId: string) {
  commit({
    ...state,
    comments: {
      ...state.comments,
      [postId]: (state.comments[postId] ?? []).filter((c) => c.id !== commentId && c.parentId !== commentId),
    },
  });
  write('delete comment', touched(supabase.from('comments').delete().eq('id', commentId).select('id')));
}

type Draft =
  | { kind: 'quote'; book: Book; page: number; quote: string; color?: string }
  | { kind: 'review'; book: Book; rating: number; review: string; spoiler?: boolean }
  | { kind: 'update'; book: Book; page: number; text: string }
  | { kind: 'thought'; book?: Book; text: string };

// Shows the post at once; resolves to whether the server took it (when it
// does not, it has gone from the feed again and a toast has said why).
export function publish(draft: Draft): Promise<boolean> {
  const id = newId();
  const owner = state.userId;
  const base = { id, friend: me(), when: t().time.now, likes: 0, comments: 0 };
  const item: FeedItem =
    draft.kind === 'quote'
      ? { ...base, kind: 'quote', book: draft.book, page: draft.page, quote: draft.quote, color: draft.color }
      : draft.kind === 'review'
        ? { ...base, kind: 'finished', book: draft.book, rating: draft.rating, review: draft.review, spoiler: draft.spoiler }
        : draft.kind === 'thought'
          ? { ...base, kind: 'thought', book: draft.book, text: draft.text }
          : { ...base, kind: 'update', book: draft.book, page: draft.page, text: draft.text };
  commit({ ...state, posts: [item, ...state.posts], times: { ...state.times, [item.id]: new Date().toISOString() } });
  if (owner) {
    const row = {
      id,
      user_id: owner,
      kind: draft.kind,
      book_id: draft.book?.id ?? null,
      page: draft.kind === 'quote' || draft.kind === 'update' ? draft.page || null : null,
      rating: draft.kind === 'review' ? draft.rating || null : null,
      body: draft.kind === 'quote' ? draft.quote : draft.kind === 'review' ? draft.review : draft.text,
      // Sent only when set, so a post without them reads the same everywhere.
      ...(draft.kind === 'quote' && draft.color ? { color: draft.color } : {}),
      ...(draft.kind === 'review' && draft.spoiler ? { spoiler: true } : {}),
    };
    const book = draft.book;
    // The book is put in the catalogue first, in case the server has not
    // seen it (added by hand, or found online and not shelved).
    const saved = book
      ? write(
          'post',
          ensureInCatalogue(owner, book).then((ensured) => (ensured.error ? ensured : supabase.from('posts').insert(row))),
        )
      : write('post', supabase.from('posts').insert(row));
    return saved.then((ok) => {
      if (!ok) takeBack(id);
      return ok;
    });
  }
  return Promise.resolve(true);
}

// A post the server did not take leaves the feed at once. Reading the feed
// again would take it out too, but with no connection that read fails as
// well, and the post would stand there as if it had been shared.
function takeBack(id: string) {
  if (!state.posts.some((item) => item.id === id)) return;
  const times = { ...state.times };
  delete times[id];
  commit({ ...state, posts: state.posts.filter((item) => item.id !== id), times });
}

export function deletePost(id: string) {
  // Deleting a planner's post unshares the planner (the server does the same).
  const item = findPost(state, id);
  if (item?.kind === 'planner') noteUnshared(item.planner.id);
  commit({
    ...state,
    posts: state.posts.filter((item) => item.id !== id),
    elsewhere: state.elsewhere.filter((item) => item.id !== id),
  });
  write('delete post', supabase.from('posts').delete().eq('id', id));
}

// Takes a planner's post out of the feed here once its owner unshares it;
// the server has already removed it.
export function forgetPlannerPost(plannerId: string) {
  const keep = (item: FeedItem) => item.kind !== 'planner' || item.planner.id !== plannerId;
  commit({ ...state, posts: state.posts.filter(keep), elsewhere: state.elsewhere.filter(keep) });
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

// One post-it per book per friend. Writing again on the same book changes
// that post-it in place: the database edits it, or leaves a new one if there
// is none (leave_postit), in one step, so a refused edit never loses the old
// words, and an edit does not count toward the day's limit.
export function leavePostIt(note: { to: string; bookId: string; text: string; color: string }) {
  const owner = state.userId;
  if (!owner) return;
  const old = state.postits.find((p) => p.from === owner && p.to === note.to && p.bookId === note.bookId);
  const postit: PostIt = old
    ? { ...old, text: note.text, color: note.color }
    : { id: newId(), from: owner, createdAt: new Date().toISOString(), ...note };
  commit({
    ...state,
    postits: old ? state.postits.map((p) => (p === old ? postit : p)) : [...state.postits, postit],
  });
  write(
    'post-it',
    supabase
      .rpc('leave_postit', {
        note_id: postit.id,
        to_reader: note.to,
        book: note.bookId,
        words: note.text,
        colour: note.color,
      })
      .then((result) => {
        if (result.error) return result;
        if (!old) flushPush();
        // This phone did not know the post-it the server edited: load it again.
        if (result.data !== postit.id) setTimeout(refreshSocial);
        return result;
      }),
    (error) => {
      // A suspended account is refused with the same code: say which it is.
      if (isSuspendedError(error)) return t().safety.suspended;
      if (error.code === '42501') return t().postitPage.friendsOnlyError;
      // 10 a day in all, 3 a day to the same friend.
      if (error.message.includes('Too many post-its to this reader')) {
        track('postit_limit', { per: 'friend' });
        return t().postitPage.tooManyForFriend;
      }
      if (error.message.includes('Too many post-its')) {
        track('postit_limit', { per: 'day' });
        return t().postitPage.tooMany;
      }
      return undefined;
    },
  );
}

// Takes a post-it off the book, for both sides: either the one who left it
// or the one whose book it is on may remove it.
export function removePostIt(id: string) {
  if (!state.userId) return;
  commit({
    ...state,
    postits: state.postits.filter((p) => p.id !== id),
    posts: state.posts.filter((item) => item.id !== id),
  });
  write('remove post-it', touched(supabase.from('postits').delete().eq('id', id).select('id')));
}

// Post-its the reader left on this friend's shelf.
// --- Blocking -------------------------------------------------------------

export function isBlocked(id: string, current: State = state): boolean {
  return current.blocked.includes(id);
}

// Blocks someone: their posts, comments, post-its, notes and shelf go from
// the reader's screens at once, and following ends both ways (the database
// removes it as well, and keeps them from following again).
export function blockPerson(id: string) {
  const owner = state.userId;
  if (!owner || id === owner || isBlocked(id)) return;
  const comments: Record<string, Comment[]> = {};
  for (const [postId, list] of Object.entries(state.comments)) comments[postId] = list.filter((c) => c.friend.id !== id);
  commit({
    ...state,
    blocked: [...state.blocked, id],
    following: state.following.filter((other) => other !== id),
    followers: state.followers.filter((other) => other !== id),
    posts: state.posts.filter((item) => item.friend.id !== id),
    comments,
    postits: state.postits.filter((p) => p.from !== id && p.to !== id),
    notes: state.notes.filter((n) => n.userId !== id),
    reading: state.reading.filter((r) => r.userId !== id),
  });
  write('block', supabase.from('blocks').insert({ blocker: owner, blocked: id }));
}

export function unblockPerson(id: string) {
  const owner = state.userId;
  if (!owner || !isBlocked(id)) return;
  commit({ ...state, blocked: state.blocked.filter((other) => other !== id) });
  write(
    'unblock',
    supabase
      .from('blocks')
      .delete()
      .eq('blocker', owner)
      .eq('blocked', id)
      .then((result) => {
        // Their posts and the rest come back with the next read.
        if (!result.error) setTimeout(refreshSocial);
        return result;
      }),
  );
}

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
    .map((p) => ({ ...p, friend: current.people[p.from] ?? { id: p.from, name: t().common.someone, handle: '' } }));
}

// --- Friends' notes and reading ---------------------------------------------

// Whether the reader has reached this page of the book, or finished it.
function reached(bookId: string, page: number): boolean {
  const entry = entryOf(bookId);
  return !!entry && (entry.status === 'read' || entry.page >= page);
}

// Notes friends shared in this book, up to the page the reader has reached,
// by page. Notes further on are only markers (lockedNotesFor).
export function friendNotesFor(bookId: string, current: State = state): PageNote[] {
  return current.notes
    .filter(
      (note) =>
        note.bookId === bookId && note.shared === true && isFriend(note.userId, current) && reached(bookId, note.page),
    )
    .map((note) => ({
      id: note.id,
      friend: current.people[note.userId] ?? { id: note.userId, name: t().common.someone, handle: '' },
      bookId: note.bookId,
      page: note.page,
      text: note.text,
      when: timeAgo(note.createdAt),
    }))
    .sort((a, b) => a.page - b.page);
}

// Friends' shared notes further on in this book than the reader: who and
// which page only. The server decides which, so the words never reach the
// phone before the reader does.
export function lockedNotesFor(bookId: string, current: State = state): (Locked & { friend: Friend })[] {
  return (current.locked?.[bookId] ?? [])
    .filter((note) => isFriend(note.userId, current))
    .map((note) => ({ ...note, friend: current.people[note.userId] ?? { id: note.userId, name: t().social.aFriend, handle: '' } }))
    .sort((a, b) => a.page - b.page);
}

async function fetchLockedNotes(bookId: string) {
  const { data, error } = await supabase.rpc('locked_note_markers', { book: bookId });
  if (error) {
    console.warn('Locked notes not loaded', error.message);
    return;
  }
  const locked = (data ?? []).map((row: { user_id: string; page: number }) => ({ userId: row.user_id, page: row.page }));
  commit({ ...state, locked: { ...state.locked, [bookId]: locked } });
}

// Asks for a book's locked notes while its notes are on screen, and again
// when the reader's page moves.
export function useLockedNotes(bookId: string, page: number) {
  const signedIn = useFeedState().userId;
  useEffect(() => {
    if (signedIn && bookId) fetchLockedNotes(bookId);
  }, [bookId, page, signedIn]);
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

// `otherFollowers` leaves the reader out: whether they follow is known here
// at once, while a count read just after a follow may not include it yet.
export type FriendShelf = {
  friend: Friend;
  bio: string;
  entries: ShelfEntry[];
  books: number;
  otherFollowers: number;
  // The books they are reading now.
  reading: Book[];
  // Where they are with each book on their shelf ('reading', 'read', …),
  // by book.
  statuses: Record<string, string>;
  // Whether the reader may see the shelf, as its owner chose. When not,
  // entries, books, reading and statuses are empty.
  visibility: LibraryVisibility;
  visible: boolean;
};

// Whether the reader may see a shelf with this setting. The server keeps
// the same rule; this keeps the screen from offering what it would refuse.
export function canSeeShelf(ownerId: string, visibility: LibraryVisibility, current: State = state): boolean {
  if (isMe(ownerId)) return true;
  if (visibility === 'public') return true;
  return visibility === 'friends' && isFriend(ownerId, current);
}

export async function fetchFriendShelf(id: string): Promise<FriendShelf | null> {
  const [profileRes, followersRes] = await Promise.all([
    supabase.from('profiles').select('id, name, handle, avatar_path, bio, library_visibility').eq('id', id).maybeSingle(),
    state.userId
      ? supabase.from('follows').select('follower', { count: 'exact', head: true }).eq('followee', id).neq('follower', state.userId)
      : supabase.from('follows').select('follower', { count: 'exact', head: true }).eq('followee', id),
  ]);
  if (profileRes.error) throw profileRes.error;
  if (!profileRes.data) return null;
  const visibility = (profileRes.data.library_visibility as LibraryVisibility | undefined) ?? 'private';
  const friend = personFromRow(profileRes.data);
  if (!canSeeShelf(id, visibility)) {
    commit({ ...state, people: { ...state.people, [id]: friend }, reading: state.reading.filter((row) => row.userId !== id) });
    return {
      friend,
      bio: profileRes.data.bio ?? '',
      entries: [],
      books: 0,
      otherFollowers: followersRes.count ?? 0,
      reading: [],
      statuses: {},
      visibility,
      visible: false,
    };
  }
  const [shelfRes, booksRes, statusRes] = await Promise.all([
    supabase.from('shelf_layouts').select('entries').eq('user_id', id).maybeSingle(),
    supabase.from('user_books').select('book_id', { count: 'exact', head: true }).eq('user_id', id),
    // Every book of theirs with where they are in it: which they read now,
    // and which the two readers have in common.
    everyRow<{ book_id: string; status: string }>((from, to, count) =>
      supabase
        .from('user_books')
        .select('book_id, status', { count: count ? 'exact' : undefined })
        .eq('user_id', id)
        .order('book_id')
        .range(from, to),
    ),
  ]);
  const entries = (shelfRes.data?.entries ?? []) as ShelfEntry[];
  const statuses: Record<string, string> = {};
  for (const row of statusRes.data ?? []) statuses[row.book_id] = row.status;
  const readingIds = Object.keys(statuses).filter((bookId) => statuses[bookId] === 'reading');
  await fetchUnknownBooks([
    ...entries.flatMap((entry) => (typeof entry === 'string' ? [entry] : 'stack' in entry ? entry.stack : [])),
    ...readingIds,
  ]);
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
    otherFollowers: followersRes.count ?? 0,
    reading: readingIds.map((bookId) => bookById(bookId)).filter((book): book is Book => !!book),
    statuses,
    visibility,
    visible: true,
  };
}

// --- Loading ---------------------------------------------------------------

async function fetchSocial(userId: string): Promise<State> {
  const [followingRes, followersRes, hiddenRes, postitsRes, blockedRes] = await Promise.all([
    supabase.from('follows').select('followee').eq('follower', userId),
    supabase.from('follows').select('follower').eq('followee', userId),
    supabase.from('hidden_posts').select('post_id').eq('user_id', userId),
    supabase.from('postits').select('*').order('created_at'),
    supabase.from('blocks').select('blocked').eq('blocker', userId),
  ]);
  const failed = [followingRes, followersRes, hiddenRes, postitsRes].find((r) => r.error);
  if (failed?.error) throw failed.error;

  // Until the blocks table is in the database the list is simply empty.
  const blocked = blockedRes.error ? [] : (blockedRes.data ?? []).map((r) => r.blocked as string);
  const away = (id: string) => blocked.includes(id);
  const following = (followingRes.data ?? []).map((r) => r.followee as string).filter((id) => !away(id));
  const followers = (followersRes.data ?? []).map((r) => r.follower as string).filter((id) => !away(id));
  const friends = following.filter((id) => followers.includes(id));

  const [everyoneRes, followedRes, notesRes] = await Promise.all([
    // Everyone's latest posts; the feed can narrow them to who the reader follows.
    supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(PAGE),
    // And the latest of the people followed (and the reader's own), so the
    // "Takip" filter is never starved by everyone else's newer posts.
    supabase
      .from('posts')
      .select('*')
      .in('user_id', [userId, ...following])
      .order('created_at', { ascending: false })
      .limit(PAGE),
    // Notes friends chose to share, every one of them, a page at a time.
    friends.length
      ? everyRow((from, to, count) =>
          supabase
            .from('notes')
            .select('id, user_id, book_id, page, body, created_at, shared', { count: count ? 'exact' : undefined })
            .in('user_id', friends)
            .eq('shared', true)
            .order('id')
            .range(from, to),
        )
      : Promise.resolve({ data: [], error: null }),
  ]);
  const failedToo = [everyoneRes, followedRes, notesRes].find((r) => r.error);
  if (failedToo?.error) throw failedToo.error;

  const byId = new Map<string, PostRow>();
  for (const row of [...((everyoneRes.data ?? []) as PostRow[]), ...((followedRes.data ?? []) as PostRow[])]) byId.set(row.id, row);
  const posts = [...byId.values()].filter((p) => !away(p.user_id));
  const postIds = posts.map((p) => p.id);
  // What the people followed, and everyone in the feed, are reading now.
  const readers = [...new Set([...following, ...posts.map((p) => p.user_id)])].filter((id) => id !== userId);
  const [likesRes, commentsRes, readingRes] = await Promise.all([
    postIds.length
      ? supabase.from('post_likes').select('post_id, user_id').in('post_id', postIds)
      : Promise.resolve({ data: [], error: null }),
    postIds.length
      ? selectComments(postIds)
      : Promise.resolve({ data: [], error: null }),
    readers.length
      ? supabase.from('user_books').select('user_id, book_id, status').in('user_id', readers).eq('status', 'reading')
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (readingRes.error) throw readingRes.error;

  const postits: PostIt[] = (postitsRes.data ?? []).filter((row) => !away(row.from_user) && !away(row.to_user)).map((row) => ({
    id: row.id,
    from: row.from_user,
    to: row.to_user,
    bookId: row.book_id,
    text: row.body,
    color: row.color,
    createdAt: row.created_at,
  }));
  const notes: NoteRow[] = (notesRes.data ?? []).filter((row) => !away(row.user_id)).map((row) => ({
    id: row.id,
    userId: row.user_id,
    bookId: row.book_id,
    page: row.page,
    text: row.body,
    createdAt: row.created_at,
    shared: row.shared === true,
  }));
  const readingRows: Reading[] = (readingRes.data ?? []).map((row) => ({ userId: row.user_id, bookId: row.book_id, status: row.status }));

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
    ? await supabase.from('profiles').select('id, name, handle, avatar_path, library_visibility').in('id', [...ids])
    : { data: [] };
  const people: Record<string, Friend> = {};
  const visibility: Record<string, LibraryVisibility> = {};
  for (const row of peopleRes.data ?? []) {
    people[row.id] = personFromRow(row);
    visibility[row.id] = (row.library_visibility as LibraryVisibility | undefined) ?? 'private';
  }
  // What someone is reading is part of their shelf, shown only as they allow.
  const circle = { ...state, userId, following, followers };
  const reading = readingRows.filter((row) => canSeeShelf(row.userId, visibility[row.userId] ?? 'private', circle));
  await fetchUnknownBooks([
    ...posts.map((p) => p.book_id ?? ''),
    ...postits.map((p) => p.bookId),
    ...reading.map((r) => r.bookId),
  ]);
  await fetchPlanners(plannerIds(posts));

  const self = me();
  const who = (id: string): Friend => (id === userId ? self : people[id] ?? { id, name: t().common.someone, handle: '' });
  const likeCount: Record<string, number> = {};
  const liked: string[] = [];
  for (const like of likesRes.data ?? []) {
    if (like.user_id === userId) liked.push(like.post_id);
    else likeCount[like.post_id] = (likeCount[like.post_id] ?? 0) + 1;
  }
  const comments: Record<string, Comment[]> = {};
  for (const row of commentsRes.data ?? []) {
    if (away(row.user_id)) continue;
    (comments[row.post_id] ??= []).push(commentFromRow(row, who(row.user_id), userId, blocked));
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
    locked: state.userId === userId ? state.locked : {},
    reading: reading.filter((row) => !away(row.userId)),
    blocked,
    times: Object.fromEntries(order),
    elsewhere: state.userId === userId ? state.elsewhere : [],
  };
}

// --- Older posts -------------------------------------------------------------

// Posts read at a time, at the start and each time older ones are asked for.
const PAGE = 60;

export type FeedScope = 'all' | 'following' | 'mine';

// The next older posts for one of the feed's filters, added under the ones
// already shown. How many came back: none means there are no older ones.
export async function loadOlderPosts(scope: FeedScope): Promise<number> {
  const owner = state.userId;
  if (!owner) return 0;
  const inScope = (item: FeedItem) =>
    item.kind !== 'postit' &&
    (scope === 'all' || (scope === 'mine' ? item.friend.id === owner : state.following.includes(item.friend.id)));
  const oldest = state.posts
    .filter(inScope)
    .map((item) => state.times[item.id])
    .filter(Boolean)
    .sort()[0];
  let query = supabase.from('posts').select('*').order('created_at', { ascending: false }).limit(PAGE);
  if (oldest) query = query.lt('created_at', oldest);
  if (scope === 'mine') query = query.eq('user_id', owner);
  if (scope === 'following') query = query.in('user_id', state.following);
  const { data, error } = await query;
  if (error) {
    showToast(t().social.olderFailed);
    return 0;
  }
  const known = new Set(state.posts.map((item) => item.id));
  const rows = ((data ?? []) as PostRow[]).filter((row) => !known.has(row.id) && !state.blocked.includes(row.user_id));
  if (!rows.length) return 0;
  const ids = rows.map((row) => row.id);
  const [likesRes, commentsRes] = await Promise.all([
    supabase.from('post_likes').select('post_id, user_id').in('post_id', ids),
    selectComments(ids),
  ]);
  const missing = [
    ...new Set([...rows.map((row) => row.user_id), ...(commentsRes.data ?? []).map((c) => c.user_id as string)]),
  ].filter((id) => id !== owner && !state.people[id]);
  const peopleRes = missing.length
    ? await supabase.from('profiles').select('id, name, handle, avatar_path').in('id', missing)
    : { data: [] };
  await fetchUnknownBooks(rows.map((row) => row.book_id ?? ''));
  await fetchPlanners(plannerIds(rows));
  if (state.userId !== owner) return 0;

  const people = { ...state.people };
  for (const row of peopleRes.data ?? []) people[row.id] = personFromRow(row);
  const self = me();
  const who = (id: string): Friend => (id === owner ? self : people[id] ?? { id, name: t().common.someone, handle: '' });
  const likeCount: Record<string, number> = {};
  const liked = [...state.liked];
  for (const like of likesRes.data ?? []) {
    if (like.user_id === owner) liked.push(like.post_id);
    else likeCount[like.post_id] = (likeCount[like.post_id] ?? 0) + 1;
  }
  const comments = { ...state.comments };
  for (const row of commentsRes.data ?? []) {
    if (state.blocked.includes(row.user_id)) continue;
    (comments[row.post_id] ??= []).push(commentFromRow(row, who(row.user_id), owner, state.blocked));
  }
  const times = { ...state.times };
  const added: FeedItem[] = [];
  for (const row of rows) {
    const item = postFromRow(row, who(row.user_id), likeCount[row.id] ?? 0, comments[row.id]?.length ?? 0);
    if (!item) continue;
    added.push(item);
    times[row.id] = row.created_at;
  }
  const posts = [...state.posts, ...added].sort((a, b) => (times[b.id] ?? '').localeCompare(times[a.id] ?? ''));
  commit({ ...state, people, liked, comments, times, posts });
  return rows.length;
}

// Posts read on their own, outside the feed's pages: kept with the feed's,
// with their likes and comments, so they open the same way. The items read;
// none if the reader changed meanwhile.
async function absorbPosts(rows: PostRow[], owner: string): Promise<FeedItem[] | null> {
  const ids = rows.map((row) => row.id);
  const [likesRes, commentsRes] = await Promise.all([
    supabase.from('post_likes').select('post_id, user_id').in('post_id', ids),
    selectComments(ids),
  ]);
  const missing = [
    ...new Set([...rows.map((row) => row.user_id), ...(commentsRes.data ?? []).map((c) => c.user_id as string)]),
  ].filter((id) => id !== owner && !state.people[id]);
  const peopleRes = missing.length
    ? await supabase.from('profiles').select('id, name, handle, avatar_path').in('id', missing)
    : { data: [] };
  await fetchUnknownBooks(rows.map((row) => row.book_id ?? ''));
  await fetchPlanners(plannerIds(rows));
  if (state.userId !== owner) return null;

  const people = { ...state.people };
  for (const row of peopleRes.data ?? []) people[row.id] = personFromRow(row);
  const self = me();
  const who = (id: string): Friend => (id === owner ? self : people[id] ?? { id, name: t().common.someone, handle: '' });
  const likeCount: Record<string, number> = {};
  const liked = new Set(state.liked);
  for (const like of likesRes.data ?? []) {
    if (like.user_id === owner) liked.add(like.post_id);
    else likeCount[like.post_id] = (likeCount[like.post_id] ?? 0) + 1;
  }
  const comments = { ...state.comments };
  for (const id of ids) comments[id] = [];
  for (const row of commentsRes.data ?? []) {
    if (state.blocked.includes(row.user_id)) continue;
    comments[row.post_id].push(commentFromRow(row, who(row.user_id), owner, state.blocked));
  }
  const times = { ...state.times };
  const read: FeedItem[] = [];
  for (const row of rows) {
    const item = postFromRow(row, who(row.user_id), likeCount[row.id] ?? 0, comments[row.id]?.length ?? 0);
    if (!item) continue;
    read.push(item);
    times[row.id] = row.created_at;
  }
  const fresh = new Map(read.map((item) => [item.id, item]));
  const elsewhere = [...state.elsewhere.filter((item) => !fresh.has(item.id)), ...read];
  // The feed's copies take the fresh counts too.
  const posts = state.posts.map((item) => fresh.get(item.id) ?? item);
  commit({ ...state, people, liked: [...liked], comments, times, posts, elsewhere });
  return read;
}

// One post read again, with its likes and comments, when its page opens: a
// link to it (a notification) may come before the feed has read it, or the
// answers it tells of. Whether it was found.
export async function fetchPost(id: string): Promise<boolean> {
  const owner = state.userId;
  if (!owner) return false;
  const { data, error } = await supabase.from('posts').select('*').eq('id', id).limit(1);
  const rows = ((data ?? []) as PostRow[]).filter((row) => !state.blocked.includes(row.user_id));
  if (error || !rows.length) return false;
  const read = await absorbPosts(rows, owner);
  return !!read?.length;
}

// --- One reader's posts ----------------------------------------------------

const PROFILE_PAGE = 20;

// One reader's posts, newest first, for the "Gönderiler" part of their page;
// `before` (a time from an earlier answer) reads the next older ones. They
// are kept with the feed's, so they open, like and take comments the same
// way. Returns their ids in order, the oldest one's time and whether there
// may be more.
export async function fetchPostsBy(
  userId: string,
  before?: string,
): Promise<{ ids: string[]; oldest?: string; more: boolean }> {
  const owner = state.userId;
  if (!owner || isBlocked(userId)) return { ids: [], more: false };
  let query = supabase
    .from('posts')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(PROFILE_PAGE);
  if (before) query = query.lt('created_at', before);
  const { data, error } = await query;
  if (error) throw error;
  const rows = (data ?? []) as PostRow[];
  if (!rows.length) return { ids: [], more: false };
  const read = await absorbPosts(rows, owner);
  if (!read) return { ids: [], more: false };
  return {
    ids: read.map((item) => item.id),
    oldest: rows[rows.length - 1].created_at,
    more: rows.length === PROFILE_PAGE,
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
      commit(cached ? { ...empty, ...(JSON.parse(cached) as State), userId, loaded: false } : { ...empty, userId });
    } catch {
      commit({ ...empty, userId });
    }
    refreshSocial();
  }, [userId]);
}
