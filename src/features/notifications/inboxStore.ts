import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';

// The notifications inbox behind the bell on the profile: what friends did,
// whether or not a push reached the phone. Written only by the database
// (see the bildirim_kutusu migration); the app reads it and marks it read.

export type NotificationKind = 'invite' | 'joined' | 'postit' | 'note' | 'follow' | 'reply';

export type InboxItem = {
  id: number;
  actor: string | null;
  kind: NotificationKind;
  title: string;
  body: string;
  path: string | null;
  createdAt: string;
  read: boolean;
};

type Row = {
  id: number;
  actor: string | null;
  kind: NotificationKind;
  title: string;
  body: string;
  path: string | null;
  created_at: string;
  read_at: string | null;
};

const fromRow = (row: Row): InboxItem => ({
  id: row.id,
  actor: row.actor,
  kind: row.kind,
  title: row.title,
  body: row.body,
  path: row.path,
  createdAt: row.created_at,
  read: !!row.read_at,
});

type State = { items: InboxItem[]; loaded: boolean };

const empty: State = { items: [], loaded: false };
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

export function useInbox() {
  const current = useSyncExternalStore(subscribe, () => state);
  return { ...current, unread: current.items.filter((item) => !item.read).length };
}

export async function refreshInbox() {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, actor, kind, title, body, path, created_at, read_at')
    .order('id', { ascending: false })
    .limit(60);
  // Before the inbox migration is applied the table is missing: the bell
  // simply stays quiet.
  if (error) {
    commit({ ...state, loaded: true });
    return;
  }
  commit({ items: ((data ?? []) as Row[]).map(fromRow), loaded: true });
}

// Marks everything read; returns the ones that were new.
export async function markInboxRead(): Promise<number[]> {
  const fresh = state.items.filter((item) => !item.read).map((item) => item.id);
  if (!fresh.length) return fresh;
  const before = state;
  commit({ ...state, items: state.items.map((item) => ({ ...item, read: true })) });
  const { error } = await supabase.rpc('read_notifications');
  if (error) commit(before);
  return fresh;
}

// Keeps the inbox current while signed in: on start, on coming back to
// the app, and as new rows arrive.
export function useInboxSync(userId: string | null) {
  useEffect(() => {
    commit(empty);
    if (!userId) return;
    refreshInbox();
    const channel = supabase
      .channel(`inbox-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `recipient=eq.${userId}` },
        (payload) => {
          const row = payload.new as Row | undefined;
          if (!row?.id || state.items.some((item) => item.id === row.id)) return;
          commit({ ...state, items: [fromRow(row), ...state.items] });
        },
      )
      .subscribe();
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refreshInbox();
    });
    return () => {
      subscription.remove();
      supabase.removeChannel(channel);
    };
  }, [userId]);
}
