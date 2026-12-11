import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/AuthProvider';
import { supabase } from '@/lib/supabase';

// What the admin screen reads. Everything comes from the admin_* functions in
// the database, which return nothing to anyone who is not in public.admins;
// nothing here decides who may see what.

export type AdminOverview = {
  users: number;
  newThisWeek: number;
  activeDay: number;
  activeWeek: number;
  signedInWeek: number;
  unconfirmed: number;
  clubs: number;
  postsWeek: number;
  commentsWeek: number;
};

export type AdminUser = {
  id: string;
  name: string;
  handle: string | null;
  avatarUri: string | null;
  signedUpAt: string;
  lastSignInAt: string | null;
  lastSeenAt: string | null;
  confirmed: boolean;
  books: number;
  posts: number;
  clubs: number;
  admin: boolean;
};

export type AdminClub = {
  id: string;
  name: string;
  color: string;
  ownerName: string;
  members: number;
  bookTitle: string | null;
  messages: number;
  notes: number;
  lastActivity: string;
  createdAt: string;
};

export type AdminRecent = {
  kind: 'post' | 'comment';
  id: string;
  postId: string;
  postKind: string;
  userId: string;
  name: string;
  handle: string | null;
  body: string;
  bookTitle: string | null;
  createdAt: string;
};

export type AdminBook = {
  id: string;
  title: string;
  author: string;
  readers: number;
  reading: number;
  addedBy: string | null;
  createdAt: string;
  // The hand-added cover photo everyone sees, if there is one.
  coverPath: string | null;
  coverUri: string | null;
};

// Rows come straight from the database functions, untyped.
async function call<T>(fn: string, args: Record<string, unknown> | undefined, map: (row: any) => T): Promise<T[]> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return ((data as any[] | null) ?? []).map(map);
}

const avatarUri = (path: string | null) => (path ? supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl : null);
const coverUri = (path: string | null) => (path ? supabase.storage.from('covers').getPublicUrl(path).data.publicUrl : null);

export async function fetchOverview(): Promise<AdminOverview | null> {
  const rows = await call('admin_overview', undefined, (r) => ({
    users: r.users,
    newThisWeek: r.new_this_week,
    activeDay: r.active_day,
    activeWeek: r.active_week,
    signedInWeek: r.signed_in_week,
    unconfirmed: r.unconfirmed,
    clubs: r.clubs,
    postsWeek: r.posts_week,
    commentsWeek: r.comments_week,
  }));
  return rows[0] ?? null;
}

export function fetchUsers(search: string): Promise<AdminUser[]> {
  return call('admin_users', { search }, (r) => ({
    id: r.id,
    name: r.name,
    handle: r.handle,
    avatarUri: avatarUri(r.avatar_path),
    signedUpAt: r.signed_up_at,
    lastSignInAt: r.last_sign_in_at,
    lastSeenAt: r.last_seen_at,
    confirmed: r.confirmed,
    books: r.books,
    posts: r.posts,
    clubs: r.clubs,
    admin: r.admin,
  }));
}

export function fetchClubs(): Promise<AdminClub[]> {
  return call('admin_clubs', undefined, (r) => ({
    id: r.id,
    name: r.name,
    color: r.color,
    ownerName: r.owner_name,
    members: r.members,
    bookTitle: r.book_title,
    messages: r.messages,
    notes: r.notes,
    lastActivity: r.last_activity,
    createdAt: r.created_at,
  }));
}

export function fetchRecent(): Promise<AdminRecent[]> {
  return call('admin_recent', { lim: 60 }, (r) => ({
    kind: r.kind,
    id: r.id,
    postId: r.post_id,
    postKind: r.post_kind,
    userId: r.user_id,
    name: r.name,
    handle: r.handle,
    body: r.body,
    bookTitle: r.book_title,
    createdAt: r.created_at,
  }));
}

export type AdminReport = {
  id: string;
  kind: 'post' | 'comment' | 'postit' | 'club_message' | 'profile' | 'club' | 'club_note';
  targetId: string;
  // Who wrote what was reported; null once their account is gone.
  reportedId: string | null;
  reason: string;
  details: string;
  excerpt: string;
  reportedName: string;
  reportedHandle: string | null;
  reportedAvatarUri: string | null;
  reporterHandle: string | null;
  createdAt: string;
  // How many open reports there are on the same item.
  count: number;
};

// Open reports, oldest first. Empty for anyone who is not an admin.
export function fetchReports(): Promise<AdminReport[]> {
  return call('admin_reports', undefined, (r) => ({
    id: r.id,
    kind: r.kind,
    targetId: r.target_id,
    reportedId: r.reported ?? null,
    reason: r.reason,
    details: r.details,
    excerpt: r.excerpt,
    reportedName: r.reported_name,
    reportedHandle: r.reported_handle,
    reportedAvatarUri: avatarUri(r.reported_avatar_path),
    reporterHandle: r.reporter_handle,
    createdAt: r.created_at,
    count: r.reports_on_same,
  }));
}

// Removes what was reported ('remove'), or closes the report and leaves it
// ('dismiss'). Every open report on the same item closes with it.
export async function resolveReport(id: string, action: 'remove' | 'dismiss'): Promise<boolean> {
  const { data, error } = await supabase.rpc('admin_resolve_report', { report: id, action });
  if (error) throw new Error(error.message);
  return data === true;
}

const bookRow = (r: any): AdminBook => ({
  id: r.id,
  title: r.title,
  author: r.author,
  readers: r.readers,
  reading: r.reading,
  addedBy: r.added_by,
  createdAt: r.created_at,
  coverPath: r.cover_path ?? null,
  coverUri: coverUri(r.cover_path ?? null),
});

export function fetchBooks(handAdded: boolean): Promise<AdminBook[]> {
  return call('admin_books', { hand_added: handAdded }, bookRow);
}

// Any book in the catalogue whose title, author or id has `search` in it,
// shelved or not, so a bad row nobody shelved can still be found.
export function findBooks(search: string): Promise<AdminBook[]> {
  return call('admin_find_books', { search }, bookRow);
}

// Puts a proper title and author in place of an unfit one. The book stays on
// every shelf it is on.
export async function fixBook(id: string, title: string, author: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('admin_fix_book', { book: id, title, author });
  if (error) throw new Error(error.message);
  return data === true;
}

// ── Suspending accounts ────────────────────────────────────────────────────
// A suspended account can still sign in and see its own things, but can share
// nothing, and what it wrote is hidden from everyone else. The database
// enforces both; see supabase/migrations/20261212010000_moderasyon.sql.

export async function suspendReader(readerId: string, reason: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('admin_suspend', { reader: readerId, reason });
  if (error) throw new Error(error.message);
  return data === true;
}

export async function unsuspendReader(readerId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('admin_unsuspend', { reader: readerId });
  if (error) throw new Error(error.message);
  return data === true;
}

// Suspended accounts and why, by id.
export async function fetchSuspended(): Promise<Map<string, string>> {
  const rows = await call('admin_suspended', undefined, (r) => [r.user_id as string, (r.reason as string) ?? ''] as const);
  return new Map(rows);
}

// Empties a reader's name, bio and city, and with `handleToo` their username
// (they pick a new one). Their photo goes separately, with removeAvatar.
export async function clearProfile(readerId: string, handleToo: boolean): Promise<boolean> {
  const { data, error } = await supabase.rpc('admin_clear_profile', { reader: readerId, handle_too: handleToo });
  if (error) throw new Error(error.message);
  return data === true;
}

// Takes away a photo other readers see: a reader's profile photo or a
// hand-added book's cover. The database empties the column and hands back the
// file's path (null when there was nothing to take or the caller is not an
// admin); the file itself can only be deleted through Storage. The public
// link may still be cached for a while after.
async function removePicture(fn: string, args: Record<string, unknown>, bucket: 'avatars' | 'covers'): Promise<boolean> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  const path = data as string | null;
  if (!path) return false;
  const removed = await supabase.storage.from(bucket).remove([path]);
  // The photo is already gone from the app; a file left behind is only clutter.
  if (removed.error) console.warn('Picture file not removed', removed.error.message);
  return true;
}

export function removeAvatar(readerId: string): Promise<boolean> {
  return removePicture('admin_remove_avatar', { reader: readerId }, 'avatars');
}

export function removeBookCover(bookId: string): Promise<boolean> {
  return removePicture('admin_remove_book_cover', { book: bookId }, 'covers');
}

// Whether the signed-in account is an admin. Undefined while asking. Decides
// where the app opens (admin accounts go straight to the admin screen); the
// data itself is guarded by the database.
//
// The last yes is kept on the device, so an admin account opens on the admin
// screen at once instead of showing the shelf first.
const REMEMBERED = 'bookish.admin';
let known: { userId: string; admin: boolean } | null = null;

function remembered(userId: string): boolean {
  try {
    return localStorage.getItem(REMEMBERED) === userId;
  } catch {
    return false;
  }
}

function remember(userId: string, admin: boolean) {
  try {
    if (admin) localStorage.setItem(REMEMBERED, userId);
    else if (localStorage.getItem(REMEMBERED) === userId) localStorage.removeItem(REMEMBERED);
  } catch {
    // Only a head start; asking the server still works.
  }
}

export function useIsAdmin(): boolean | undefined {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const [answer, setAnswer] = useState<{ userId: string; admin: boolean } | null>(() =>
    known?.userId === userId ? known : userId && remembered(userId) ? { userId, admin: true } : null,
  );

  useEffect(() => {
    if (!userId) return;
    let current = true;
    supabase.rpc('is_admin').then(({ data, error }) => {
      // Offline, keep what was known rather than lock an admin out or in.
      if (!current || error) return;
      known = { userId, admin: data === true };
      remember(userId, known.admin);
      setAnswer(known);
    });
    return () => {
      current = false;
    };
  }, [userId]);

  if (!userId) return false;
  return answer?.userId === userId ? answer.admin : undefined;
}

// Tells the server the reader is around, when the app opens and each time it
// comes back to the front. The server writes at most once an hour; this
// keeps the calls down to one every quarter of an hour.
export function useMarkSeen(userId: string | null) {
  useEffect(() => {
    if (!userId) return;
    let last = 0;
    const mark = () => {
      if (Date.now() - last < 15 * 60 * 1000) return;
      last = Date.now();
      supabase.rpc('mark_seen').then(() => {});
    };
    mark();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') mark();
    });
    return () => subscription.remove();
  }, [userId]);
}
