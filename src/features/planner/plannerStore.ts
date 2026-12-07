import { useEffect, useSyncExternalStore } from 'react';

import { showToast } from '@/components/ui';
import type { Planner } from '@/data/planner';
import { isLocal, newId, uploadPicture, useLibrary } from '@/features/library/libraryStore';
import { supabase } from '@/lib/supabase';
import { t } from '@/i18n';

// The reader's planners, and the ones other readers shared that showed up in
// the feed. The photos are private (the planners bucket): shown from signed
// addresses, which last a week and are asked for again on every load.

type Row = {
  id: string;
  user_id: string;
  title: string;
  year: number | null;
  spine: string;
  cover_path: string;
  spread_path: string | null;
  shared: boolean;
  created_at: string;
};

type State = {
  userId: string | null;
  loaded: boolean;
  mine: Planner[];
  // Other readers' shared planners, by id.
  others: Record<string, Planner>;
};

const empty: State = { userId: null, loaded: false, mine: [], others: {} };
let state: State = empty;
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

const WEEK = 60 * 60 * 24 * 7;

async function signed(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data } = await supabase.storage.from('planners').createSignedUrls(paths, WEEK);
  const out: Record<string, string> = {};
  data?.forEach((item) => {
    if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  });
  return out;
}

async function fromRows(rows: Row[]): Promise<Planner[]> {
  const urls = await signed(rows.flatMap((row) => [row.cover_path, ...(row.spread_path ? [row.spread_path] : [])]));
  return rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    title: row.title,
    year: row.year,
    spine: row.spine,
    coverPath: row.cover_path,
    coverUri: urls[row.cover_path],
    spreadPath: row.spread_path ?? undefined,
    spreadUri: row.spread_path ? urls[row.spread_path] : undefined,
    shared: row.shared,
    createdAt: row.created_at,
  }));
}

async function load(userId: string) {
  const { data, error } = await supabase.from('planners').select('*').eq('user_id', userId).order('created_at');
  if (state.userId !== userId) return;
  // Before the planners migration is in, there is nothing to show.
  if (error) {
    commit({ ...state, loaded: true });
    return;
  }
  const mine = await fromRows((data ?? []) as Row[]);
  if (state.userId !== userId) return;
  // Planners added while this was on its way stay.
  const fresh = state.mine.filter(
    (planner) => !mine.some((row) => row.id === planner.id) && isLocal(planner.coverUri ?? ''),
  );
  commit({ ...state, loaded: true, mine: [...mine, ...fresh] });
}

// The reader's planners, oldest first, loaded once they are signed in.
export function usePlanners(): Planner[] {
  const { userId } = useLibrary();
  const current = useSyncExternalStore(subscribe, () => state);
  useEffect(() => {
    if (userId === state.userId) return;
    commit({ ...empty, userId });
    if (userId) load(userId);
  }, [userId]);
  return current.mine;
}

// One planner, the reader's own or one shared in the feed.
export function usePlanner(id: string | undefined): Planner | undefined {
  usePlanners();
  const current = useSyncExternalStore(subscribe, () => state);
  if (!id) return undefined;
  return current.mine.find((planner) => planner.id === id) ?? current.others[id];
}

export function plannerById(id: string): Planner | undefined {
  return state.mine.find((planner) => planner.id === id) ?? state.others[id];
}

// Fetches the planners behind feed posts. The ones not shared (or hidden by
// a block) do not come back, and their posts are left out.
export async function fetchPlanners(ids: string[]): Promise<void> {
  const unknown = [...new Set(ids)].filter((id) => !plannerById(id));
  if (!unknown.length) return;
  const { data, error } = await supabase.from('planners').select('*').in('id', unknown);
  if (error || !data?.length) return;
  const found = await fromRows(data as Row[]);
  const others = { ...state.others };
  for (const planner of found) if (planner.userId !== state.userId) others[planner.id] = planner;
  commit({ ...state, others });
}

// --- Changes ---------------------------------------------------------------

function change(id: string, update: (planner: Planner) => Planner) {
  commit({
    ...state,
    mine: state.mine.map((planner) => (planner.id === id ? update(planner) : planner)),
  });
}

// One after another, so a planner is saved before its intro page is.
let queue: Promise<unknown> = Promise.resolve();
// Resolves to whether the change was saved.
function write(label: string, run: (userId: string) => Promise<void>, undo?: () => void): Promise<boolean> {
  const userId = state.userId;
  if (!userId) return Promise.resolve(false);
  const job = queue
    .then(() => run(userId))
    .then(() => true)
    .catch((error: Error) => {
      console.warn(`Not saved: ${label}`, error.message);
      undo?.();
      showToast(t().planner.notReady);
      return false;
    });
  queue = job;
  return job;
}

const fail = (result: { error: { message: string } | null }) => {
  if (result.error) throw new Error(result.error.message);
};

// A new planner from the photo of its cover. Shown at once; the photo goes
// up and the planner is saved behind it.
export function addPlanner(details: {
  title: string;
  year: number | null;
  cover: { uri: string; spine: string };
}): string {
  const id = newId();
  const planner: Planner = {
    id,
    userId: state.userId ?? '',
    title: details.title,
    year: details.year,
    spine: details.cover.spine,
    coverUri: details.cover.uri,
    shared: false,
    createdAt: new Date().toISOString(),
  };
  commit({ ...state, mine: [...state.mine, planner] });
  write(
    'planner',
    async (userId) => {
      const coverPath = await uploadPicture('planners', userId, `${id}-cover-${Date.now()}`, details.cover.uri);
      fail(
        await supabase.from('planners').insert({
          id,
          title: details.title,
          year: details.year,
          spine: details.cover.spine,
          cover_path: coverPath,
        }),
      );
      change(id, (current) => ({ ...current, coverPath }));
    },
    () => commit({ ...state, mine: state.mine.filter((p) => p.id !== id) }),
  );
  return id;
}

// A new name or year, and a new cover photo if one was picked. The old
// photo is removed once the new one is in.
export function editPlanner(
  id: string,
  details: {
    title: string;
    year: number | null;
    cover?: { uri: string; spine: string };
  },
) {
  const before = plannerById(id);
  if (!before) return;
  const { cover } = details;
  change(id, (planner) => ({
    ...planner,
    title: details.title,
    year: details.year,
    ...(cover ? { coverUri: cover.uri, spine: cover.spine } : {}),
  }));
  write(
    'edit planner',
    async (userId) => {
      const old = plannerById(id)?.coverPath;
      const coverPath = cover ? await uploadPicture('planners', userId, `${id}-cover-${Date.now()}`, cover.uri) : null;
      fail(
        await supabase
          .from('planners')
          .update({
            title: details.title,
            year: details.year,
            ...(coverPath && cover ? { cover_path: coverPath, spine: cover.spine } : {}),
          })
          .eq('id', id),
      );
      if (!coverPath) return;
      change(id, (planner) => ({ ...planner, coverPath }));
      if (old) await supabase.storage.from('planners').remove([old]);
    },
    () => change(id, () => before),
  );
}

// The photo of the open first spread, new or in place of the last one.
export function setSpread(id: string, uri: string) {
  const before = plannerById(id);
  if (!before) return;
  change(id, (planner) => ({ ...planner, spreadUri: uri }));
  write(
    'intro page',
    async (userId) => {
      const old = plannerById(id)?.spreadPath;
      const spreadPath = await uploadPicture('planners', userId, `${id}-spread-${Date.now()}`, uri);
      fail(await supabase.from('planners').update({ spread_path: spreadPath }).eq('id', id));
      change(id, (planner) => ({ ...planner, spreadPath }));
      if (old) await supabase.storage.from('planners').remove([old]);
    },
    () => change(id, (planner) => ({ ...planner, spreadUri: before.spreadUri })),
  );
}

// Puts the intro page in the feed, or takes it out. The server writes and
// removes the post that goes with it; resolves once it has.
export function setShared(id: string, shared: boolean): Promise<boolean> {
  const before = plannerById(id);
  if (!before || (shared && !before.spreadUri)) return Promise.resolve(false);
  change(id, (planner) => ({ ...planner, shared }));
  return write(
    'planner sharing',
    async () => fail(await supabase.from('planners').update({ shared }).eq('id', id)),
    () => change(id, (planner) => ({ ...planner, shared: before.shared })),
  );
}

// The planner's post was deleted from the feed, which unshares it on the
// server too.
export function noteUnshared(id: string) {
  change(id, (planner) => ({ ...planner, shared: false }));
}

// Takes the planner away with its photos, and its post if it had one.
export function removePlanner(id: string) {
  if (!state.mine.some((planner) => planner.id === id)) return;
  commit({ ...state, mine: state.mine.filter((planner) => planner.id !== id) });
  write('remove planner', async () => {
    // Read from the account: photos may have gone up since it was removed here.
    const { data } = await supabase.from('planners').select('cover_path, spread_path').eq('id', id).maybeSingle();
    fail(await supabase.from('planners').delete().eq('id', id));
    const paths = [data?.cover_path, data?.spread_path].filter((path): path is string => !!path);
    if (paths.length) await supabase.storage.from('planners').remove(paths);
  });
}
