import { useEffect, useSyncExternalStore } from 'react';

import type { Book } from '@/data/books';
import type { Friend } from '@/data/feed';
import { allFinishes, allSessions } from '@/data/readingLog';
import { me, personFromRow } from '@/features/feed/feedStore';
import { isHobby } from '@/features/hobby/hobby';
import { libraryState, saveToCatalogue } from '@/features/library/libraryStore';
import { flushPush } from '@/features/notifications/push';
import { todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import { locale, localized, t } from '@/i18n';

// Reading challenges the reader is in: alone, or with friends who joined
// with the invite code. Each counts one thing between two dates. Members
// see each other's numbers only (challenge_progress on the server), never
// the books or days behind them. The reader's own number is counted here,
// from their shelf, so it moves the moment they read.

export type ChallengeKind = 'books' | 'pages' | 'days' | 'picked';
export type Challenge = {
  id: string;
  title: string;
  kind: ChallengeKind;
  target: number;
  startsOn: string;
  endsOn: string;
  owner: string;
  inviteCode: string;
  members: string[];
  // Friends asked in who have not answered yet, and who asked them.
  pending: { invitee: string; inviter: string }[];
};

type State = {
  userId: string | null;
  loaded: boolean;
  challenges: Challenge[];
  people: Record<string, Friend>;
  // Other members' numbers, by challenge and member.
  progress: Record<string, Record<string, number>>;
  // The books the reader ticked, by 'picked' challenge.
  picked: Record<string, string[]>;
  // Challenges friends asked the reader into, not yet answered.
  invites: ChallengeInvite[];
};

// A friend asked the reader into a challenge (challenge_invites). The
// reader sees what it counts and who asked before saying yes.
export type ChallengeInvite = {
  challengeId: string;
  title: string;
  kind: ChallengeKind;
  target: number;
  startsOn: string;
  endsOn: string;
  members: number;
  from: Friend;
};

const empty: State = { userId: null, loaded: false, challenges: [], people: {}, progress: {}, picked: {}, invites: [] };

// What each kind counts, in the reader's words.
export const kindLabel: Record<ChallengeKind, string> = localized((strings) => strings.challenge.kinds);

// A number with its unit: "4 kitap", "4 books", "1 book".
export function amountOf(kind: ChallengeKind, n: number): string {
  return t().units[kind](n, n.toLocaleString(locale()));
}

// The unit alone, as it goes after n: "kitap"; "book" or "books".
export function unitOf(kind: ChallengeKind, n: number): string {
  return t().units[kind](n, '').trim();
}

const cacheKey = (userId: string) => `bookish.challenges.${userId}`;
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

export function useChallenges(): State {
  return useSyncExternalStore(subscribe, () => state);
}

export function challengeById(id: string, current: State = state): Challenge | undefined {
  return current.challenges.find((challenge) => challenge.id === id);
}

export function isChallengeOwner(challenge: Challenge): boolean {
  return challenge.owner === state.userId;
}

export function challengePerson(id: string, current: State = state): Friend {
  if (id === current.userId) return me();
  return current.people[id] ?? { id, name: t().common.someone, handle: '' };
}

export function inviteById(challengeId: string, current: State = state): ChallengeInvite | undefined {
  return current.invites.find((invite) => invite.challengeId === challengeId);
}

// Who is in a challenge the reader was asked into, by how far each has got:
// the members' numbers as members see them (challenge_progress), shown to
// an invitee before saying yes. Empty until the server shares them.
export function inviteStandings(invite: ChallengeInvite, current: State = state): { friend: Friend; value: number }[] {
  return Object.entries(current.progress[invite.challengeId] ?? {})
    .map(([id, value]) => ({ friend: challengePerson(id, current), value }))
    .sort((a, b) => b.value - a.value);
}

export function pickedIn(challengeId: string, current: State = state): string[] {
  return current.picked[challengeId] ?? [];
}

// --- Counting ----------------------------------------------------------------

const within = (challenge: Challenge, date: string) => date >= challenge.startsOn && date <= challenge.endsOn;

// The reader's own number, by the same rules as challenge_progress.
function ownValue(challenge: Challenge, current: State): number {
  switch (challenge.kind) {
    case 'books':
      return allFinishes().filter((finish) => within(challenge, finish.date)).length;
    case 'pages':
      return allSessions()
        .filter((session) => within(challenge, session.date))
        .reduce((sum, session) => sum + session.pages, 0);
    case 'days':
      return new Set(allSessions().filter((session) => within(challenge, session.date)).map((session) => session.date)).size;
    case 'picked': {
      const picked = new Set(pickedIn(challenge.id, current));
      return allFinishes().filter((finish) => picked.has(finish.book.id) && within(challenge, finish.date)).length;
    }
  }
}

export function valueOf(challenge: Challenge, userId: string, current: State = state): number {
  if (userId === current.userId) return ownValue(challenge, current);
  return current.progress[challenge.id]?.[userId] ?? 0;
}

// Members by how far they have got, furthest first.
export function standings(challenge: Challenge, current: State = state): { friend: Friend; value: number; me: boolean }[] {
  return challenge.members
    .map((id) => ({ friend: challengePerson(id, current), value: valueOf(challenge, id, current), me: id === current.userId }))
    .sort((a, b) => b.value - a.value || Number(b.me) - Number(a.me));
}

export type Phase = 'upcoming' | 'running' | 'over';
export function phaseOf(challenge: Challenge, today: string = todayIso()): Phase {
  if (today < challenge.startsOn) return 'upcoming';
  if (today > challenge.endsOn) return 'over';
  return 'running';
}

// Whole days left, counting today.
export function daysLeft(challenge: Challenge, today: string = todayIso()): number {
  const day = (date: string) => {
    const [y, m, d] = date.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.max(0, Math.round((day(challenge.endsOn) - day(today)) / 86400000) + 1);
}

// --- Loading -----------------------------------------------------------------

type ChallengeRow = {
  id: string;
  title: string;
  kind: ChallengeKind;
  target: number;
  starts_on: string;
  ends_on: string;
  owner: string;
  invite_code: string;
  challenge_members: { user_id: string }[];
  challenge_invites: { invitee: string; inviter: string }[] | null;
};

function fromRow(row: ChallengeRow): Challenge {
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    target: row.target,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    owner: row.owner,
    inviteCode: row.invite_code,
    members: row.challenge_members.map((member) => member.user_id),
    pending: row.challenge_invites ?? [],
  };
}

async function fetchChallenges(userId: string): Promise<State> {
  const [challengesRes, pickedRes, invites] = await Promise.all([
    supabase
      .from('challenges')
      .select('id, title, kind, target, starts_on, ends_on, owner, invite_code, challenge_members(user_id), challenge_invites(invitee, inviter)')
      .order('ends_on', { ascending: false }),
    supabase.from('challenge_books').select('challenge_id, book_id').eq('user_id', userId),
    fetchInvites(),
  ]);
  if (challengesRes.error) throw challengesRes.error;
  if (pickedRes.error) throw pickedRes.error;
  const challenges = ((challengesRes.data ?? []) as ChallengeRow[]).map(fromRow);

  // Numbers for challenges shared with others, and for the ones the reader
  // was asked into (who is in them, before saying yes).
  const shared = challenges.filter((c) => c.members.length > 1).map((c) => c.id);
  const counted = [...shared, ...invites.map((invite) => invite.challengeId)];
  const progressRes = await Promise.all(counted.map((id) => supabase.rpc('challenge_progress', { challenge: id })));
  const progress: State['progress'] = {};
  counted.forEach((id, index) => {
    const res = progressRes[index];
    // An invite's numbers are a preview: without them it still shows.
    if (res.error) {
      if (index < shared.length) throw res.error;
      return;
    }
    progress[id] = Object.fromEntries(
      ((res.data ?? []) as { user_id: string; value: number }[]).map((row) => [row.user_id, row.value]),
    );
  });

  const others = [
    ...new Set([
      ...challenges.flatMap((c) => [...c.members, ...c.pending.map((p) => p.invitee)]),
      ...Object.values(progress).flatMap((values) => Object.keys(values)),
    ]),
  ].filter((id) => id !== userId);
  const peopleRes = others.length
    ? await supabase.from('profiles').select('id, name, handle, avatar_path').in('id', others)
    : { data: [], error: null };
  if (peopleRes.error) throw peopleRes.error;
  const people: Record<string, Friend> = {};
  for (const row of peopleRes.data ?? []) people[row.id] = personFromRow(row);

  const picked: State['picked'] = {};
  for (const row of pickedRes.data ?? []) (picked[row.challenge_id] ??= []).push(row.book_id);
  return { userId, loaded: true, challenges, people, progress, picked, invites };
}

type InviteRow = {
  challenge_id: string;
  title: string;
  kind: ChallengeKind;
  target: number;
  starts_on: string;
  ends_on: string;
  members: number;
  inviter: string;
  inviter_name: string | null;
  inviter_handle: string | null;
  inviter_avatar: string | null;
};

// Open invites. None when the server has no invites yet, so challenges
// still load before the invites migration is in.
async function fetchInvites(): Promise<ChallengeInvite[]> {
  const { data, error } = await supabase.rpc('my_challenge_invites');
  if (error) {
    console.warn('Challenge invites not loaded', error.message);
    return state.invites;
  }
  return ((data ?? []) as InviteRow[]).map((row) => ({
    challengeId: row.challenge_id,
    title: row.title,
    kind: row.kind,
    target: row.target,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    members: row.members,
    from: personFromRow({ id: row.inviter, name: row.inviter_name, handle: row.inviter_handle, avatar_path: row.inviter_avatar }),
  }));
}

let loading: Promise<void> | null = null;

export function refreshChallenges(): Promise<void> {
  const owner = state.userId;
  if (!owner) return Promise.resolve();
  if (loading) return loading;
  loading = fetchChallenges(owner)
    .then((fresh) => {
      if (state.userId === owner) commit(fresh);
    })
    .catch((error: Error) => {
      console.warn('Challenges not loaded', error.message);
      if (state.userId === owner) commit({ ...state, loaded: true });
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

// Swaps in the signed-in reader's challenges: the phone's copy first, then the account's.
export function useChallengeSync(userId: string | null) {
  useEffect(() => {
    if (!userId) {
      commit(empty);
      return;
    }
    try {
      const cached = localStorage.getItem(cacheKey(userId));
      const saved = cached ? (JSON.parse(cached) as State) : null;
      // A copy kept before pending invites were loaded has none.
      const challenges = (saved?.challenges ?? []).map((challenge) => ({ ...challenge, pending: challenge.pending ?? [] }));
      commit(saved ? { ...empty, ...saved, challenges, userId, loaded: false } : { ...empty, userId });
    } catch {
      commit({ ...empty, userId });
    }
    refreshChallenges();
  }, [userId]);
}

// --- Changes -----------------------------------------------------------------

export async function createChallenge(draft: {
  title: string;
  kind: ChallengeKind;
  target: number;
  startsOn: string;
  endsOn: string;
}): Promise<string> {
  const { data, error } = await supabase.rpc('create_challenge', {
    title: draft.title.trim(),
    kind: draft.kind,
    target: draft.target,
    starts: draft.startsOn,
    ends: draft.endsOn,
  });
  if (error) throw error;
  await refreshChallenges();
  return data as string;
}

export type ChallengePreview = {
  id: string;
  title: string;
  kind: ChallengeKind;
  target: number;
  startsOn: string;
  endsOn: string;
  members: number;
  joined: boolean;
};

// Asks friends into a challenge. Returns how many were asked: friends
// already in, or no longer friends, are skipped by the server.
export async function inviteFriends(challengeId: string, readers: string[]): Promise<number> {
  if (!readers.length) return 0;
  const { data, error } = await supabase.rpc('invite_to_challenge', { challenge: challengeId, readers });
  if (error) throw error;
  flushPush();
  return data as number;
}

// Says yes to an invite: the reader joins and the challenge comes in.
export async function acceptInvite(challengeId: string): Promise<string> {
  const { data, error } = await supabase.rpc('accept_challenge_invite', { challenge: challengeId });
  if (error) throw error;
  flushPush();
  // The invite goes and the challenge comes in with one fresh load, so a
  // page showing the invite turns into the challenge without a gap. A load
  // already under way began before the join; wait it out and load again.
  await loading?.catch(() => undefined);
  await refreshChallenges();
  return data as string;
}

// Lets an invite go. Shows at once; a refused delete brings it back.
export async function declineInvite(challengeId: string) {
  const owner = state.userId;
  if (!owner) return;
  const before = state.invites;
  commit({ ...state, invites: before.filter((invite) => invite.challengeId !== challengeId) });
  const { error } = await supabase.from('challenge_invites').delete().eq('challenge_id', challengeId).eq('invitee', owner);
  if (error) {
    commit({ ...state, invites: before });
    throw error;
  }
}

export async function previewChallenge(code: string): Promise<ChallengePreview | null> {
  const { data, error } = await supabase.rpc('challenge_preview', { code });
  if (error) throw error;
  const row = (
    data as { id: string; title: string; kind: ChallengeKind; target: number; starts_on: string; ends_on: string; members: number; joined: boolean }[]
  )[0];
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    kind: row.kind,
    target: row.target,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    members: row.members,
    joined: row.joined,
  };
}

export async function joinChallenge(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_challenge', { code });
  if (error) throw error;
  flushPush();
  await refreshChallenges();
  return data as string;
}

export async function leaveChallenge(challengeId: string) {
  const owner = state.userId;
  if (!owner) return;
  const { error } = await supabase.from('challenge_members').delete().eq('challenge_id', challengeId).eq('user_id', owner);
  if (error) throw error;
  commit({ ...state, challenges: state.challenges.filter((challenge) => challenge.id !== challengeId) });
}

export async function deleteChallenge(challengeId: string) {
  const { error } = await supabase.from('challenges').delete().eq('id', challengeId);
  if (error) throw error;
  commit({ ...state, challenges: state.challenges.filter((challenge) => challenge.id !== challengeId) });
}

// Ticks a book as counting for a 'picked' challenge, or unticks it. Shows
// at once; a refused write is said and the list read again.
export async function togglePick(challengeId: string, book: Book) {
  const owner = state.userId;
  if (!owner) return;
  const now = pickedIn(challengeId);
  const has = now.includes(book.id);
  commit({ ...state, picked: { ...state.picked, [challengeId]: has ? now.filter((id) => id !== book.id) : [...now, book.id] } });
  if (!has) await saveToCatalogue(book);
  const { error } = has
    ? await supabase.from('challenge_books').delete().eq('challenge_id', challengeId).eq('user_id', owner).eq('book_id', book.id)
    : await supabase.from('challenge_books').insert({ challenge_id: challengeId, user_id: owner, book_id: book.id });
  if (error) {
    console.warn('Pick not saved', error.message);
    await refreshChallenges();
    throw error;
  }
}

// Books on the reader's shelf, to pick from: read ones first. Puzzle books
// never count towards a challenge, so they are not offered.
export function pickableBooks(): string[] {
  const entries = libraryState().entries;
  return Object.keys(entries)
    .filter((id) => !isHobby(entries[id]))
    .sort((a, b) => Number(entries[b].status === 'read') - Number(entries[a].status === 'read'));
}
