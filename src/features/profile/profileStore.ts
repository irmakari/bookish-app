import { useSyncExternalStore } from 'react';

export type Profile = {
  name: string;
  handle: string;
  bio: string;
  city: string;
  goal: number;
  avatarUri?: string;
  // Friend ids the reader follows.
  following: string[];
  followers: number;
  notifications: { notes: boolean; friends: boolean; reminders: boolean };
};

const KEY = 'bookish.profile.v1';

const initial: Profile = {
  name: 'Deniz',
  handle: 'deniz',
  bio: 'Kürk Mantolu Madonna’yı her yıl yeniden okurum.',
  city: 'İstanbul',
  goal: 24,
  following: ['ece', 'mert', 'zeynep', 'can', 'selin'],
  followers: 48,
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

export function updateProfile(change: Partial<Profile>) {
  profile = { ...profile, ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    // Still changed for this session.
  }
  listeners.forEach((listener) => listener());
}

export function useProfile(): Profile {
  return useSyncExternalStore(subscribe, () => profile);
}

export function currentProfile(): Profile {
  return profile;
}

export function toggleFollow(friendId: string) {
  const following = profile.following.includes(friendId)
    ? profile.following.filter((id) => id !== friendId)
    : [...profile.following, friendId];
  updateProfile({ following });
}

// A handle is lower case letters, digits, dots and underscores, 3–20 long.
export function handleProblem(handle: string): string | null {
  if (handle.length < 3) return 'En az 3 karakter olmalı';
  if (handle.length > 20) return 'En fazla 20 karakter olabilir';
  if (!/^[a-z0-9._]+$/.test(handle)) return 'Sadece küçük harf, rakam, nokta ve alt çizgi';
  if (['ece', 'mert', 'zeynep', 'can', 'selin', 'ecereads', 'mertokur'].includes(handle)) return 'Bu kullanıcı adı alınmış';
  return null;
}

export function resetProfile() {
  updateProfile(initial);
}
