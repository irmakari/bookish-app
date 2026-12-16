import { useEffect, useSyncExternalStore } from 'react';

import { showToast } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import type { Friend } from '@/data/feed';
import { me, personFromRow } from '@/features/feed/feedStore';
import { fetchUnknownBooks, libraryState, newId, saveToCatalogue, setStatus } from '@/features/library/libraryStore';
import { timeAgo } from '@/lib/dates';
import { flushPush } from '@/features/notifications/push';
import { suspendedOr } from '@/features/safety/suspension';
import { dropById, idToSend, putById, type Unsent } from '@/lib/optimistic';
import { supabase } from '@/lib/supabase';
import { t } from '@/i18n';

// Book clubs the reader is in: who else is in them, the book each is on,
// how far everyone has got and what they said about it. Read on sign-in and
// whenever a club screen opens; a copy stays on the phone so the clubs show
// before the network answers.

export type ClubBook = { id: string; bookId: string; status: 'current' | 'done'; startsOn: string; endsOn?: string };
export type ClubMember = { userId: string; role: 'owner' | 'member' };
export type Club = {
  id: string;
  name: string;
  about: string;
  color: string;
  owner: string;
  inviteCode: string;
  // The most readers the club takes; its owner sets it, up to 30.
  maxMembers: number;
  // Open clubs are listed for everyone and taken without the code.
  isPublic: boolean;
  members: ClubMember[];
  current?: ClubBook;
  past: ClubBook[];
};
export type ClubNote = { id: string; clubBookId: string; userId: string; page: number; text: string; createdAt: string };
// A line in the club's chat, with the page its writer was on in the club's book.
export type ClubMessage = {
  id: string;
  clubId: string;
  userId: string;
  clubBookId?: string;
  page: number;
  text: string;
  createdAt: string;
  // The earlier message this one answers.
  replyTo?: string;
  // Written by the database when the reader joined or left; a plain
  // message has none.
  kind?: 'joined' | 'left';
};
// An open club the reader is not in, as the clubs tab lists it.
export type OpenClub = {
  id: string;
  name: string;
  about: string;
  bookId: string | null;
  endsOn?: string;
  members: number;
  seats: number;
};
// How far a member is in a book, from their shelf.
type Progress = { page: number; status: string };

type State = {
  userId: string | null;
  loaded: boolean;
  clubs: Club[];
  people: Record<string, Friend>;
  // Keyed `${userId}:${bookId}`.
  progress: Record<string, Progress>;
  // Keyed by club book.
  notes: Record<string, ClubNote[]>;
  // Keyed by club, oldest first.
  messages: Record<string, ClubMessage[]>;
  // When the reader last had each club's chat open.
  seen: Record<string, string>;
  // Open clubs to join, busiest first.
  openClubs: OpenClub[];
};

const empty: State = { userId: null, loaded: false, clubs: [], people: {}, progress: {}, notes: {}, messages: {}, seen: {}, openClubs: [] };

// Clubs no longer pick a colour; the column still wants one.
const clubColor = '#2F4A3A';

const cacheKey = (userId: string) => `bookish.clubs.${userId}`;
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

export function useClubs(): State {
  return useSyncExternalStore(subscribe, () => state);
}

export function clubById(id: string, current: State = state): Club | undefined {
  return current.clubs.find((club) => club.id === id);
}

export function isClubOwner(club: Club): boolean {
  return club.owner === state.userId;
}

// A reader founds at most 2 clubs and joins at most 5 founded by others; the
// server keeps to it too. Leaving or deleting a club makes room again.
export const MAX_FOUNDED_CLUBS = 2;
export const MAX_JOINED_CLUBS = 5;

export function foundedClubs(current: State = state): number {
  return current.clubs.filter((club) => club.owner === current.userId).length;
}

export function clubPerson(id: string, current: State = state): Friend {
  if (id === current.userId) return me();
  return current.people[id] ?? { id, name: t().common.someone, handle: '' };
}

// Where a member is in a book. The reader's own page comes straight from
// their shelf, so it moves the moment they log a page.
export function pageOf(userId: string, bookId: string, current: State = state): number {
  const book = bookById(bookId);
  const pages = book?.pages ?? 0;
  if (userId === current.userId) {
    const entry = libraryState().entries[bookId];
    if (!entry) return 0;
    return entry.status === 'read' ? pages : entry.page;
  }
  const progress = current.progress[`${userId}:${bookId}`];
  if (!progress) return 0;
  return progress.status === 'read' ? pages : progress.page;
}

// Notes on a club's book, by page, with who wrote them.
export function notesFor(clubBookId: string, current: State = state) {
  return (current.notes[clubBookId] ?? [])
    .map((note) => ({ ...note, friend: clubPerson(note.userId, current), when: timeAgo(note.createdAt) }))
    .sort((a, b) => a.page - b.page || a.createdAt.localeCompare(b.createdAt));
}

// --- Reading ---------------------------------------------------------------

type ClubRow = {
  id: string;
  name: string;
  about: string;
  color: string;
  owner: string;
  invite_code: string;
  max_members?: number;
  // Missing on a database without open clubs yet.
  is_public?: boolean;
  created_at: string;
  club_members: { user_id: string; role: ClubMember['role']; joined_at: string }[];
  club_books: { id: string; book_id: string; status: ClubBook['status']; starts_on: string; ends_on: string | null; created_at: string }[];
  club_messages: MessageRow[];
};

type MessageRow = {
  id: string;
  club_id: string;
  user_id: string;
  club_book_id: string | null;
  page: number;
  body: string;
  created_at: string;
  // Missing on a database that has not had the replies migration yet.
  reply_to?: string | null;
  kind?: string | null;
};

// Every column, so a database with or without `reply_to` reads the same.
const messageColumns = '*';

function messageFromRow(row: MessageRow): ClubMessage {
  return {
    id: row.id,
    clubId: row.club_id,
    userId: row.user_id,
    clubBookId: row.club_book_id ?? undefined,
    page: row.page,
    text: row.body,
    createdAt: row.created_at,
    replyTo: row.reply_to ?? undefined,
    kind: row.kind === 'joined' || row.kind === 'left' ? row.kind : undefined,
  };
}

// Merges messages by id, oldest first.
function mergeMessages(...lists: ClubMessage[][]): ClubMessage[] {
  const byId = new Map<string, ClubMessage>();
  for (const list of lists) for (const message of list) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => moment(a.createdAt) - moment(b.createdAt));
}

function clubFromRow(row: ClubRow): Club {
  const books = [...row.club_books]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(
      (b): ClubBook => ({ id: b.id, bookId: b.book_id, status: b.status, startsOn: b.starts_on, endsOn: b.ends_on ?? undefined }),
    );
  return {
    id: row.id,
    name: row.name,
    about: row.about,
    color: row.color,
    owner: row.owner,
    inviteCode: row.invite_code,
    maxMembers: row.max_members ?? MAX_SEATS,
    isPublic: row.is_public ?? false,
    members: [...row.club_members]
      .sort((a, b) => (a.role === 'owner' ? -1 : b.role === 'owner' ? 1 : a.joined_at.localeCompare(b.joined_at)))
      .map((m) => ({ userId: m.user_id, role: m.role })),
    current: books.find((b) => b.status === 'current'),
    past: books.filter((b) => b.status === 'done'),
  };
}

async function fetchClubs(userId: string) {
  // With each club, the last few lines of its chat for the preview and the unread count.
  const { data, error } = await supabase
    .from('clubs')
    .select(
      `*, club_members(user_id, role, joined_at), club_books(id, book_id, status, starts_on, ends_on, created_at), club_messages(${messageColumns})`,
    )
    .order('created_at', { ascending: false })
    .order('created_at', { referencedTable: 'club_messages', ascending: false })
    .limit(30, { referencedTable: 'club_messages' });
  if (error) throw error;
  const rows = (data ?? []) as ClubRow[];
  const clubs = rows.map(clubFromRow);
  const latest: Record<string, ClubMessage[]> = {};
  for (const row of rows) latest[row.id] = row.club_messages.map(messageFromRow);

  const others = [...new Set(clubs.flatMap((c) => c.members.map((m) => m.userId)))].filter((id) => id !== userId);
  const bookIds = [...new Set(clubs.flatMap((c) => [c.current, ...c.past].filter(Boolean).map((b) => b!.bookId)))];

  // Members' progress comes from the server's club_progress: the page and
  // status on the club's current book only, whoever can see their shelves.
  const running = clubs.filter((c) => c.current);
  const [peopleRes, progressRes] = await Promise.all([
    others.length
      ? supabase.from('profiles').select('id, name, handle, avatar_path').in('id', others)
      : Promise.resolve({ data: [], error: null }),
    Promise.all(others.length ? running.map((c) => supabase.rpc('club_progress', { club: c.id })) : []),
    fetchUnknownBooks(bookIds),
  ]);
  if (peopleRes.error) throw peopleRes.error;
  const progressRows = progressRes.flatMap((res) => {
    if (res.error) throw res.error;
    return (res.data ?? []) as { user_id: string; book_id: string; page: number; status: string }[];
  });

  const people: Record<string, Friend> = {};
  for (const row of peopleRes.data ?? []) people[row.id] = personFromRow(row);
  const progress: Record<string, Progress> = {};
  for (const row of progressRows) {
    if (row.user_id === userId) continue;
    progress[`${row.user_id}:${row.book_id}`] = { page: row.page, status: row.status };
  }
  return { userId, loaded: true, clubs, people, progress, latest };
}

let loading: Promise<void> | null = null;

export function refreshClubs(): Promise<void> {
  const owner = state.userId;
  if (!owner) return Promise.resolve();
  if (loading) return loading;
  loading = fetchClubs(owner)
    .then(({ latest, ...fresh }) => {
      if (state.userId !== owner) return;
      const messages: State['messages'] = {};
      for (const club of fresh.clubs) messages[club.id] = mergeMessages(state.messages[club.id] ?? [], latest[club.id] ?? []);
      commit({ ...state, ...fresh, messages });
    })
    .catch((error: Error) => {
      console.warn('Clubs not loaded', error.message);
      if (state.userId === owner) commit({ ...state, loaded: true });
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

export async function refreshNotes(clubBookId: string) {
  const { data, error } = await supabase
    .from('club_notes')
    .select('id, club_book_id, user_id, page, body, created_at')
    .eq('club_book_id', clubBookId)
    .order('created_at');
  if (error) {
    console.warn('Club notes not loaded', error.message);
    return;
  }
  const notes = (data ?? []).map(
    (row): ClubNote => ({
      id: row.id,
      clubBookId: row.club_book_id,
      userId: row.user_id,
      page: row.page,
      text: row.body,
      createdAt: row.created_at,
    }),
  );
  commit({ ...state, notes: { ...state.notes, [clubBookId]: notes } });
}

// Swaps in the signed-in reader's clubs: the phone's copy first, then the account's.
export function useClubSync(userId: string | null) {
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
    refreshClubs();
  }, [userId]);
}

// --- Changes ---------------------------------------------------------------

// The club's book goes on the reader's shelf as being read, unless it is
// already there as being read or read.
function shelveForClub(book: Book) {
  const status = libraryState().entries[book.id]?.status;
  if (status !== 'reading' && status !== 'read') setStatus(book.id, 'reading');
}

// The limits a club can have, and the most there is.
export const MAX_SEATS = 30;
export const SEAT_OPTIONS = [5, 10, 20, MAX_SEATS];

export async function createClub(draft: {
  name: string;
  about: string;
  book: Book;
  endsOn?: string;
  seats: number;
  open: boolean;
}) {
  await saveToCatalogue(draft.book);
  const { data, error } = await supabase.rpc('create_club', {
    name: draft.name.trim(),
    about: draft.about.trim(),
    color: clubColor,
    book: draft.book.id,
    ends: draft.endsOn ?? null,
    seats: draft.seats,
    // Only when asked for, so an invite-only club is founded even on a
    // database that does not know open clubs yet.
    ...(draft.open ? { open: true } : {}),
  });
  if (error) throw error;
  shelveForClub(draft.book);
  await refreshClubs();
  return data as string;
}

// The owner changes how many readers the club takes. Lowering it sends
// nobody away; it only keeps new readers out.
export async function setClubSeats(clubId: string, seats: number) {
  const before = clubById(clubId)?.maxMembers ?? MAX_SEATS;
  const put = (n: number) =>
    commit({ ...state, clubs: state.clubs.map((club) => (club.id === clubId ? { ...club, maxMembers: n } : club)) });
  put(seats);
  const { error } = await supabase.from('clubs').update({ max_members: seats }).eq('id', clubId);
  if (error) {
    put(before);
    throw error;
  }
}

// The owner opens the club to everyone or keeps it to the invited.
export async function setClubPublic(clubId: string, open: boolean) {
  const put = (value: boolean) =>
    commit({ ...state, clubs: state.clubs.map((club) => (club.id === clubId ? { ...club, isPublic: value } : club)) });
  put(open);
  const { error } = await supabase.from('clubs').update({ is_public: open }).eq('id', clubId);
  if (error) {
    put(!open);
    throw error;
  }
}

// The open clubs the reader could join. None when the server does not
// answer (or does not know open clubs yet): an old list could offer clubs
// that are full or closed by now.
export async function refreshOpenClubs() {
  if (!state.userId) return;
  const { data, error } = await supabase.rpc('open_clubs');
  if (error) {
    console.warn('Open clubs not loaded', error.message);
    if (state.openClubs.length) commit({ ...state, openClubs: [] });
    return;
  }
  const rows = (data ?? []) as {
    id: string;
    name: string;
    about: string;
    book_id: string | null;
    ends_on: string | null;
    members: number;
    seats: number;
  }[];
  await fetchUnknownBooks(rows.map((row) => row.book_id).filter((id): id is string => !!id));
  commit({
    ...state,
    openClubs: rows.map((row) => ({
      id: row.id,
      name: row.name,
      about: row.about,
      bookId: row.book_id,
      endsOn: row.ends_on ?? undefined,
      members: row.members,
      seats: row.seats,
    })),
  });
}

export async function joinOpenClub(clubId: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_open_club', { club: clubId });
  if (error) throw error;
  commit({ ...state, openClubs: state.openClubs.filter((club) => club.id !== clubId) });
  await refreshClubs();
  const book = clubById(data as string)?.current;
  const found = book ? bookById(book.bookId) : undefined;
  if (found) shelveForClub(found);
  return data as string;
}

export async function startNextBook(clubId: string, book: Book, endsOn?: string) {
  await saveToCatalogue(book);
  const { error } = await supabase.rpc('start_club_book', { club: clubId, book: book.id, ends: endsOn ?? null });
  if (error) throw error;
  shelveForClub(book);
  await refreshClubs();
}

export type ClubPreview = {
  id: string;
  name: string;
  about: string;
  color: string;
  bookId: string | null;
  members: number;
  joined: boolean;
  seats: number;
};

export async function previewClub(code: string): Promise<ClubPreview | null> {
  const { data, error } = await supabase.rpc('club_preview', { code });
  if (error) throw error;
  const row = (
    data as {
      id: string;
      name: string;
      about: string;
      color: string;
      book_id: string | null;
      members: number;
      joined: boolean;
      seats?: number;
    }[]
  )[0];
  if (!row) return null;
  if (row.book_id) await fetchUnknownBooks([row.book_id]);
  return {
    id: row.id,
    name: row.name,
    about: row.about,
    color: row.color,
    bookId: row.book_id,
    members: row.members,
    joined: row.joined,
    seats: row.seats ?? MAX_SEATS,
  };
}

export async function joinClub(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_club', { code });
  if (error) throw error;
  await refreshClubs();
  const book = clubById(data as string)?.current;
  const found = book ? bookById(book.bookId) : undefined;
  if (found) shelveForClub(found);
  return data as string;
}

export async function leaveClub(clubId: string) {
  const owner = state.userId;
  if (!owner) return;
  const { error } = await supabase.from('club_members').delete().eq('club_id', clubId).eq('user_id', owner);
  if (error) throw error;
  commit({ ...state, clubs: state.clubs.filter((club) => club.id !== clubId) });
}

export async function deleteClub(clubId: string) {
  const { error } = await supabase.from('clubs').delete().eq('id', clubId);
  if (error) throw error;
  commit({ ...state, clubs: state.clubs.filter((club) => club.id !== clubId) });
}

// The last club note not saved (optimistic.ts, Unsent).
let unsentNote: Unsent | null = null;

// Resolves to whether the server took the note.
export function addClubNote(clubBookId: string, page: number, text: string): Promise<boolean> {
  const owner = state.userId;
  if (!owner) return Promise.resolve(false);
  // The account is part of the place: another reader's words never take this id.
  const place = `${owner}/${clubBookId}`;
  const id = idToSend(unsentNote, place, text, newId);
  unsentNote = null;
  const note: ClubNote = { id, clubBookId, userId: owner, page, text, createdAt: new Date().toISOString() };
  commit({ ...state, notes: putById(state.notes, clubBookId, note) });
  // Not saved: the words go back to the field (club/[id]/notes.tsx), so the
  // note leaves the list rather than show twice when sent again.
  const takeBack = () => {
    if (state.userId !== owner) return;
    commit({ ...state, notes: dropById(state.notes, clubBookId, id) });
    unsentNote = { place, text, id };
  };
  return Promise.resolve(
    supabase
      .from('club_notes')
      .upsert(
        { id, club_book_id: clubBookId, user_id: owner, page, body: text },
        { onConflict: 'id', ignoreDuplicates: true },
      ),
  ).then(
    ({ error }) => {
      if (!error) return true;
      console.warn('Not saved: club note', error.message);
      showToast(suspendedOr(error, t().club.noteFailed));
      takeBack();
      refreshNotes(clubBookId);
      return false;
    },
    () => {
      takeBack();
      return false;
    },
  );
}

export function deleteClubNote(clubBookId: string, noteId: string) {
  commit({ ...state, notes: { ...state.notes, [clubBookId]: (state.notes[clubBookId] ?? []).filter((n) => n.id !== noteId) } });
  supabase
    .from('club_notes')
    .delete()
    .eq('id', noteId)
    .then(({ error }) => {
      if (error) refreshNotes(clubBookId);
    });
}

// --- Chat --------------------------------------------------------------------

export function messagesFor(clubId: string, current: State = state) {
  return (current.messages[clubId] ?? []).map((message) => ({
    ...message,
    friend: clubPerson(message.userId, current),
    when: timeAgo(message.createdAt),
  }));
}

// A server time ("…05.123456+00:00") or a phone time ("…05.123Z") as a
// number, so the two compare by the moment and not by their spelling.
function moment(iso: string | undefined): number {
  if (!iso) return 0;
  return Date.parse(iso.replace(/(\.\d{3})\d+/, '$1')) || 0;
}

// Lines from others since the reader last had the chat open, or since they
// last wrote there themselves, from any device: whoever answers has read.
export function unreadIn(clubId: string, current: State = state): number {
  const lines = current.messages[clubId] ?? [];
  let since = moment(current.seen[clubId]);
  for (const line of lines) if (line.userId === current.userId) since = Math.max(since, moment(line.createdAt));
  return lines.filter((line) => line.userId !== current.userId && moment(line.createdAt) > since).length;
}

export function markChatSeen(clubId: string) {
  const last = state.messages[clubId]?.at(-1)?.createdAt;
  const seen = state.seen[clubId];
  if (seen && moment(seen) >= moment(last)) return;
  // The server's clock may run ahead of the phone's.
  const now = new Date().toISOString();
  commit({ ...state, seen: { ...state.seen, [clubId]: last && moment(last) > moment(now) ? last : now } });
}

export async function refreshMessages(clubId: string) {
  const { data, error } = await supabase
    .from('club_messages')
    .select(messageColumns)
    .eq('club_id', clubId)
    .order('created_at', { ascending: false })
    .limit(300);
  if (error) {
    console.warn('Club chat not loaded', error.message);
    return;
  }
  const fresh = ((data ?? []) as MessageRow[]).map(messageFromRow);
  // Lines not saved yet stay; everything else comes from the server.
  const pending = (state.messages[clubId] ?? []).filter((m) => unsent.has(m.id));
  commit({ ...state, messages: { ...state.messages, [clubId]: mergeMessages(fresh, pending) } });
}

// Keeps the clubs list's unread counts live while it is open: a line written
// in any of the reader's clubs arrives as it is sent. The database sends only
// lines the reader may read, so only their own clubs'. Returns the function
// that stops listening.
export function listenToClubChats(): () => void {
  const channel = supabase
    .channel(`club-chats-${newId()}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'club_messages' }, (payload) => {
      const message = messageFromRow(payload.new as MessageRow);
      if (!state.clubs.some((club) => club.id === message.clubId)) return;
      const lines = state.messages[message.clubId] ?? [];
      commit({ ...state, messages: { ...state.messages, [message.clubId]: mergeMessages(lines, [message]) } });
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// Keeps the chat live while it is open: lines others write arrive as they
// are sent. Returns the function that stops listening.
export function listenToChat(clubId: string): () => void {
  // A fresh topic each time: the client hands back a channel that is still
  // closing if the same name is asked for again right after leaving it.
  const channel = supabase
    .channel(`club-chat-${clubId}-${newId()}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'club_messages', filter: `club_id=eq.${clubId}` },
      (payload) => {
        const message = messageFromRow(payload.new as MessageRow);
        if (!state.people[message.userId] && message.userId !== state.userId) refreshClubs();
        commit({ ...state, messages: { ...state.messages, [clubId]: mergeMessages(state.messages[clubId] ?? [], [message]) } });
      },
    )
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'club_messages' }, (payload) => {
      const gone = (payload.old as { id?: string }).id;
      if (!gone || !state.messages[clubId]?.some((m) => m.id === gone)) return;
      commit({ ...state, messages: { ...state.messages, [clubId]: state.messages[clubId].filter((m) => m.id !== gone) } });
    })
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

const unsent = new Set<string>();

// The last chat message not sent (optimistic.ts, Unsent).
let unsentMessage: Unsent | null = null;

// Resolves to whether the server took the message; when it does not, the
// message has left the chat again and a toast has said why.
export function sendClubMessage(club: Club, text: string, replyTo?: string): Promise<boolean> {
  const owner = state.userId;
  if (!owner) return Promise.resolve(false);
  // The account and the message answered are part of the place: another
  // reader's words never take this id.
  const place = `${owner}/${club.id}/${replyTo ?? ''}`;
  const id = idToSend(unsentMessage, place, text, newId);
  unsentMessage = null;
  const clubBook = club.current;
  const message: ClubMessage = {
    id,
    clubId: club.id,
    userId: owner,
    clubBookId: clubBook?.id,
    page: clubBook ? pageOf(owner, clubBook.bookId) : 0,
    text,
    createdAt: new Date().toISOString(),
    replyTo,
  };
  unsent.add(message.id);
  commit({
    ...state,
    messages: { ...state.messages, [club.id]: mergeMessages(state.messages[club.id] ?? [], [message]) },
    seen: { ...state.seen, [club.id]: message.createdAt },
  });
  const row: Record<string, string | number | null> = {
    id: message.id,
    club_id: club.id,
    user_id: owner,
    club_book_id: message.clubBookId ?? null,
    page: message.page,
    body: text,
  };
  // Sent again under the same id, a message the server already has stays one
  // row, and its readers are told once.
  const insert = (withReply: boolean) =>
    supabase
      .from('club_messages')
      .upsert(withReply && replyTo ? { ...row, reply_to: replyTo } : row, { onConflict: 'id', ignoreDuplicates: true });
  const failed = (error: { message: string }) => {
    console.warn('Not sent: club message', error.message);
    showToast(suspendedOr(error, t().club.messageFailed));
    commit({ ...state, messages: { ...state.messages, [club.id]: (state.messages[club.id] ?? []).filter((m) => m.id !== message.id) } });
    // The words go back to the field (club/[id]/chat.tsx).
    if (state.userId === owner) unsentMessage = { place, text, id };
    return false;
  };
  return Promise.resolve(insert(true))
    // Until the replies migration is on the database, the answer still goes
    // out, only without its quote.
    .then((result) => (result.error && replyTo && /reply_to/.test(result.error.message) ? insert(false) : result))
    .then(
      ({ error }) => {
        unsent.delete(message.id);
        if (error) return failed(error);
        flushPush();
        return true;
      },
      () => {
        unsent.delete(message.id);
        return failed({ message: 'network' });
      },
    );
}

export function deleteClubMessage(clubId: string, messageId: string) {
  commit({ ...state, messages: { ...state.messages, [clubId]: (state.messages[clubId] ?? []).filter((m) => m.id !== messageId) } });
  supabase
    .from('club_messages')
    .delete()
    .eq('id', messageId)
    .then(({ error }) => {
      if (error) refreshMessages(clubId);
    });
}
