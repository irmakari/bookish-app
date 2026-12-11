import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { type Avatar, DEFAULT_AVATAR } from '@/features/avatar/avatar';
import { noteRoomReading, today } from '@/features/library/libraryStore';
import { flushPush } from '@/features/notifications/push';
import { showcaseOn } from '@/features/showcase/showcase';
import { showcaseRoom } from '@/features/showcase/showcaseData';
import { localIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

// Who is reading in a club's reading room, and the reader's own sitting.
// The room lives in the database (room_sessions, see the okuma_odasi
// migration), written only through its functions, so every member sees the
// same room; this keeps a live copy of the open room and of the reader's
// own sitting, which carries on when the app is closed and opened again.

export type Sitting = {
  id: string;
  clubId: string;
  userId: string;
  seat: string;
  bookId: string | null;
  startedAt: number;
  confirmedAt: number;
  pausedAt: number | null;
  pausedSeconds: number;
};

type Row = {
  id: string;
  club_id: string;
  user_id: string;
  seat: string;
  book_id: string | null;
  started_at: string;
  confirmed_at: string;
  paused_at: string | null;
  paused_seconds: number;
  ended_at: string | null;
};

// A sitting nobody confirmed for this long is forgotten: the server closes
// it the next time anyone looks, and it is not shown meanwhile.
export const FORGOTTEN_AFTER = 150 * 60_000;
// When the phone asks "still reading?", after the last confirmation.
export const ASK_AFTER = 120 * 60_000;

function fromRow(row: Row): Sitting {
  return {
    id: row.id,
    clubId: row.club_id,
    userId: row.user_id,
    seat: row.seat,
    bookId: row.book_id,
    startedAt: Date.parse(row.started_at),
    confirmedAt: Date.parse(row.confirmed_at),
    pausedAt: row.paused_at ? Date.parse(row.paused_at) : null,
    pausedSeconds: row.paused_seconds,
  };
}

const open = (row: Row | null | undefined): row is Row =>
  !!row?.id && !row.ended_at && Date.now() - Date.parse(row.confirmed_at) < FORGOTTEN_AFTER;

// Seconds read so far, breaks left out.
export function secondsRead(sitting: Sitting, now: number) {
  return Math.max(0, Math.floor(((sitting.pausedAt ?? now) - sitting.startedAt) / 1000) - sitting.pausedSeconds);
}

// --- The store ------------------------------------------------------------

type State = {
  // Open sittings by club, as last heard.
  rooms: Record<string, Sitting[]>;
  // Avatars of readers in rooms: null for one who has not made one.
  avatars: Record<string, Avatar | null>;
  mine: Sitting | null;
  // Whether `mine` has been heard from the server since signing in.
  known: boolean;
};

// Nobody's room; the showcase (development only) seats its made-up readers.
const emptyRoom = (): State => (showcaseOn() ? showcaseRoom() : { rooms: {}, avatars: {}, mine: null, known: false });
let state: State = emptyRoom();
const listeners = new Set<() => void>();

function commit(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useRoomState(): State {
  return useSyncExternalStore(subscribe, () => state);
}

function setMine(sitting: Sitting | null) {
  const rooms = { ...state.rooms };
  // The reader's own sitting shows in its room at once, and nowhere else.
  for (const clubId of Object.keys(rooms)) rooms[clubId] = rooms[clubId].filter((s) => s.userId !== state.mine?.userId && s.id !== sitting?.id);
  if (sitting) rooms[sitting.clubId] = [...(rooms[sitting.clubId] ?? []), sitting];
  commit({ ...state, rooms, mine: sitting, known: true });
}

function placeInRoom(clubId: string, row: Row) {
  const others = (state.rooms[clubId] ?? []).filter((s) => s.id !== row.id && s.userId !== row.user_id);
  const rooms = { ...state.rooms, [clubId]: open(row) ? [...others, fromRow(row)] : others };
  const mine = state.mine?.id === row.id ? (open(row) ? fromRow(row) : null) : state.mine;
  commit({ ...state, rooms, mine });
  if (open(row) && !(row.user_id in state.avatars)) loadAvatars([row.user_id]);
}

async function loadAvatars(ids: string[]) {
  const missing = ids.filter((id) => !(id in state.avatars));
  if (!missing.length) return;
  // Asked once: a failure leaves them as made-up avatars.
  commit({ ...state, avatars: { ...state.avatars, ...Object.fromEntries(missing.map((id) => [id, null])) } });
  const { data } = await supabase.from('profiles').select('id, avatar').in('id', missing);
  const found = Object.fromEntries(
    ((data ?? []) as { id: string; avatar: Partial<Avatar> | null }[]).map((row) => [
      row.id,
      row.avatar ? { ...DEFAULT_AVATAR, ...row.avatar } : null,
    ]),
  );
  commit({ ...state, avatars: { ...state.avatars, ...found } });
}

// A reader changed their avatar: the room shows it next time it is asked.
export function forgetAvatar(userId: string) {
  const avatars = { ...state.avatars };
  delete avatars[userId];
  commit({ ...state, avatars });
}

export async function refreshRoom(clubId: string) {
  const { data, error } = await supabase
    .from('room_sessions')
    .select('id, club_id, user_id, seat, book_id, started_at, confirmed_at, paused_at, paused_seconds, ended_at')
    .eq('club_id', clubId)
    .is('ended_at', null);
  if (error) {
    console.warn('Reading room not loaded', error.message);
    return;
  }
  const rows = ((data ?? []) as Row[]).filter(open);
  commit({ ...state, rooms: { ...state.rooms, [clubId]: rows.map(fromRow) } });
  loadAvatars(rows.map((row) => row.user_id));
}

// The room as last heard, outside of rendering.
export function roomNow(clubId: string): Sitting[] {
  return state.rooms[clubId] ?? [];
}

// Keeps a club's room live while it is on screen.
export function useRoom(clubId: string | undefined) {
  useEffect(() => {
    if (!clubId) return;
    refreshRoom(clubId);
    const channel = supabase
      .channel(`club-room-${clubId}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_sessions', filter: `club_id=eq.${clubId}` },
        (payload) => {
          const row = (payload.new as Row | undefined)?.id ? (payload.new as Row) : null;
          if (row) placeInRoom(clubId, row);
        },
      )
      .subscribe();
    // A sitting can be forgotten while the room is open: look again now and then.
    const sweep = setInterval(() => refreshRoom(clubId), 5 * 60_000);
    return () => {
      clearInterval(sweep);
      supabase.removeChannel(channel);
    };
  }, [clubId]);
  const current = useRoomState();
  return clubId ? (current.rooms[clubId] ?? []) : [];
}

// --- The reader's own sitting ---------------------------------------------

// On start and on coming back: the sitting carries on from the server.
export async function refreshMySitting() {
  const { data, error } = await supabase.rpc('my_room_session');
  if (error) return;
  setMine(open(data as Row | null) ? fromRow(data as Row) : null);
}

export function useMySittingSync(userId: string | null) {
  useEffect(() => {
    if (!userId) {
      commit(emptyRoom());
      return;
    }
    refreshMySitting();
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refreshMySitting();
    });
    return () => subscription.remove();
  }, [userId]);
}

// The reader's own open sitting, in whichever club.
export function useMySitting(): Sitting | null {
  return useRoomState().mine;
}

export type EnterResult = 'ok' | 'taken' | 'failed';

export async function enterRoom(clubId: string, seat: string, bookId: string | null): Promise<EnterResult> {
  const { data, error } = await supabase.rpc('enter_room', { club: clubId, seat, book: bookId, day: today() });
  if (error) {
    if (error.code === '23505') {
      refreshRoom(clubId);
      return 'taken';
    }
    console.warn('Not seated', error.message);
    return 'failed';
  }
  setMine(fromRow(data as Row));
  flushPush();
  return 'ok';
}

export async function moveSeat(seat: string): Promise<EnterResult> {
  const before = state.mine;
  if (!before) return 'failed';
  setMine({ ...before, seat });
  const { data, error } = await supabase.rpc('move_room_seat', { seat });
  if (error) {
    setMine(before);
    if (error.code === '23505') {
      refreshRoom(before.clubId);
      return 'taken';
    }
    return 'failed';
  }
  setMine(fromRow(data as Row));
  return 'ok';
}

export async function pauseReading(paused: boolean) {
  const before = state.mine;
  if (!before) return;
  const at = Date.now();
  // At once on screen; the server's own clock settles it.
  setMine(
    paused
      ? { ...before, pausedAt: before.pausedAt ?? at }
      : {
          ...before,
          pausedAt: null,
          pausedSeconds: before.pausedSeconds + (before.pausedAt ? Math.round((at - before.pausedAt) / 1000) : 0),
          confirmedAt: at,
        },
  );
  const { data, error } = await supabase.rpc('pause_room', { paused });
  if (error) {
    setMine(before);
    return;
  }
  setMine(open(data as Row | null) ? fromRow(data as Row) : null);
}

export async function stillReading() {
  const { data, error } = await supabase.rpc('still_reading');
  if (error) return false;
  setMine(open(data as Row | null) ? fromRow(data as Row) : null);
  return !!state.mine;
}

// Gets up. Returns the minutes read, or null if it could not be saved.
export async function leaveRoom(): Promise<number | null> {
  const before = state.mine;
  setMine(null);
  const { data, error } = await supabase.rpc('leave_room');
  if (error) {
    setMine(before);
    return null;
  }
  const minutes = (data as number | null) ?? 0;
  if (before?.bookId && minutes >= 1) {
    noteRoomReading({ id: before.id, date: localIso(new Date(before.startedAt)), bookId: before.bookId, pages: 0, minutes });
  }
  return minutes;
}
