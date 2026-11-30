import { useEffect, useSyncExternalStore } from 'react';

import { uploadPicture } from '@/features/library/libraryStore';
import { supabase } from '@/lib/supabase';

export type Profile = {
  // The account this profile belongs to, once signed in.
  id?: string;
  name: string;
  handle: string;
  bio: string;
  city: string;
  goal: number;
  avatarUri?: string;
  notifications: { notes: boolean; friends: boolean; reminders: boolean };
};

const KEY = 'bookish.profile.v1';

const initial: Profile = {
  name: '',
  handle: '',
  bio: '',
  city: '',
  goal: 24,
  notifications: { notes: true, friends: true, reminders: false },
};

function load(): Profile {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? { ...initial, ...(JSON.parse(saved) as Profile) } : initial;
  } catch {
    return initial;
  }
}

let profile = load();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// The fields kept on the server, in its column names.
function toRow(change: Partial<Profile>) {
  const row: Record<string, unknown> = {};
  if (change.name !== undefined) row.name = change.name;
  if (change.handle !== undefined) row.handle = change.handle || null;
  if (change.bio !== undefined) row.bio = change.bio;
  if (change.city !== undefined) row.city = change.city;
  if (change.goal !== undefined) row.goal = change.goal;
  if (change.notifications !== undefined) {
    row.notify_notes = change.notifications.notes;
    row.notify_friends = change.notifications.friends;
    row.notify_reminders = change.notifications.reminders;
  }
  return row;
}

export function updateProfile(change: Partial<Profile>) {
  profile = { ...profile, ...change };
  // Saved to the account too, when there is one; the device copy is shown
  // straight away either way.
  const row = toRow(change);
  // A new photo from the phone goes up to storage first.
  const owner = profile.id;
  if (owner && change.avatarUri !== undefined) {
    const uri = change.avatarUri;
    if (!uri) {
      supabase.from('profiles').update({ avatar_path: null }).eq('id', owner).then(() => {});
    } else if (uri.startsWith('file:') || uri.startsWith('ph:')) {
      uploadPicture('avatars', owner, `avatar-${Date.now()}`, uri)
        .then((path) => supabase.from('profiles').update({ avatar_path: path }).eq('id', owner))
        .then((result) => {
          if (result?.error) console.warn('Avatar not saved', result.error.message);
        })
        .catch((error: Error) => console.warn('Avatar not uploaded', error.message));
    }
  }
  if (profile.id && Object.keys(row).length) {
    supabase.from('profiles').update(row).eq('id', profile.id).then(({ error }) => {
      if (error) console.warn('Profile not saved', error.message);
    });
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // Still changed for this session.
  }
  listeners.forEach((listener) => listener());
}

// Loads the signed-in reader's profile from the server once per account.
export function useServerProfile(userId: string | null) {
  useEffect(() => {
    if (!userId) return;
    let current = true;
    supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
      .then(({ data }) => {
        if (!current || !data) return;
        profile = {
          ...profile,
          id: userId,
          name: data.name || profile.name,
          handle: data.handle ?? '',
          bio: data.bio ?? '',
          city: data.city ?? '',
          goal: data.goal ?? 24,
          avatarUri: data.avatar_path
            ? supabase.storage.from('avatars').getPublicUrl(data.avatar_path).data.publicUrl
            : undefined,
          notifications: {
            notes: data.notify_notes,
            friends: data.notify_friends,
            reminders: data.notify_reminders,
          },
        };
        try {
          localStorage.setItem(KEY, JSON.stringify(profile));
        } catch {
          // Shown from memory for this session.
        }
        listeners.forEach((listener) => listener());
      });
    return () => {
      current = false;
    };
  }, [userId]);
}

export function useProfile(): Profile {
  return useSyncExternalStore(subscribe, () => profile);
}

export function currentProfile(): Profile {
  return profile;
}

// A handle is lower case letters, digits, dots and underscores, 3–20 long.
export function handleProblem(handle: string): string | null {
  if (handle.length < 3) return 'En az 3 karakter olmalı';
  if (handle.length > 20) return 'En fazla 20 karakter olabilir';
  if (!/^[a-z0-9._]+$/.test(handle)) return 'Sadece küçük harf, rakam, nokta ve alt çizgi';
  return null;
}

export function resetProfile() {
  updateProfile(initial);
}
