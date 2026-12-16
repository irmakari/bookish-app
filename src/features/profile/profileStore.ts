import { useEffect, useSyncExternalStore } from 'react';

import { showToast } from '@/components/ui';

import { type Bookplate, bookplateFrom, DEFAULT_BOOKPLATE } from '@/features/bookplate/bookplate';
import { isLocal, uploadPicture } from '@/features/library/libraryStore';
import { refreshInbox } from '@/features/notifications/inboxStore';
import { suspendedOr } from '@/features/safety/suspension';
import { undoRefused } from '@/lib/optimistic';
import { supabase } from '@/lib/supabase';
import { currentLanguage, t, useLanguage } from '@/i18n';

// Who can see the reader's shelf: everyone signed in, friends (people who
// follow each other) or only the reader.
export type LibraryVisibility = 'public' | 'friends' | 'private';

export type Profile = {
  // The account this profile belongs to, once signed in.
  id?: string;
  name: string;
  handle: string;
  bio: string;
  goal: number;
  // Books a month, or null when the reader keeps no monthly goal.
  monthlyGoal: number | null;
  avatarUri?: string;
  notifications: { notes: boolean; friends: boolean; reminders: boolean };
  // Club chat as a push notification (notify_chat). Kept apart from the
  // others so saving them never writes a column an older database lacks.
  notifyChat: boolean;
  libraryVisibility: LibraryVisibility;
  // The ex libris label inside the covers of the reader's books.
  bookplate: Bookplate;
};

// Each account keeps its own copy on the device, so the next person to sign
// in here never sees the last one's name, photo or settings.
const cacheKey = (userId: string) => `bookish.profile.${userId}`;
// Before copies were kept per account there was one for the whole device.
const LEGACY_KEY = 'bookish.profile.v1';

const initial: Profile = {
  name: '',
  handle: '',
  bio: '',
  goal: 24,
  monthlyGoal: null,
  notifications: { notes: true, friends: true, reminders: false },
  notifyChat: true,
  // Until the account says otherwise, the closed choice.
  libraryVisibility: 'private',
  bookplate: DEFAULT_BOOKPLATE,
};

function read(key: string): Partial<Profile> | null {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as Partial<Profile>) : null;
  } catch {
    return null;
  }
}

// The device's copy of this account's profile. The old shared copy is
// taken over only if it was this account's, and is dropped either way.
function load(userId: string): Profile {
  let saved = read(cacheKey(userId));
  const legacy = read(LEGACY_KEY);
  if (legacy) {
    if (!saved && legacy.id === userId) saved = legacy;
    try {
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      // Ignored on the next start instead.
    }
  }
  return { ...initial, ...saved, id: userId };
}

// Signed out, there is no profile.
let profile: Profile = initial;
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
  if (change.goal !== undefined) row.goal = change.goal;
  if (change.monthlyGoal !== undefined) row.monthly_goal = change.monthlyGoal;
  if (change.libraryVisibility !== undefined) row.library_visibility = change.libraryVisibility;
  if (change.bookplate !== undefined) row.bookplate = change.bookplate;
  if (change.notifications !== undefined) {
    row.notify_notes = change.notifications.notes;
    row.notify_friends = change.notifications.friends;
    row.notify_reminders = change.notifications.reminders;
  }
  if (change.notifyChat !== undefined) row.notify_chat = change.notifyChat;
  return row;
}

function save() {
  try {
    if (profile.id) localStorage.setItem(cacheKey(profile.id), JSON.stringify(profile));
  } catch {
    // Still changed for this session.
  }
  listeners.forEach((listener) => listener());
}

const avatarUrl = (path: string) => supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;

// A photo picked on this device goes up to storage, then the account points
// at it and the profile shows it from there, not from a file the phone may
// clear. Until that has worked the device keeps the picked file and tries
// again on the next start.
let uploading: string | null = null;
function uploadAvatar(owner: string, uri: string) {
  if (uploading === uri) return;
  uploading = uri;
  uploadPicture('avatars', owner, `avatar-${Date.now()}`, uri)
    .then(async (path) => {
      const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', owner);
      if (error) throw error;
      // Only if it is still the photo the reader has on.
      if (profile.id === owner && profile.avatarUri === uri) {
        profile = { ...profile, avatarUri: avatarUrl(path) };
        save();
      }
    })
    .catch((error: Error) => {
      console.warn('Avatar not saved', error.message);
      showToast(t().editProfile.photoNotSaved);
    })
    .finally(() => {
      if (uploading === uri) uploading = null;
    });
}

export function updateProfile(change: Partial<Profile>) {
  const photoChanged = 'avatarUri' in change && change.avatarUri !== profile.avatarUri;
  const before = profile;
  profile = { ...profile, ...change };
  // Saved to the account too, when there is one; the device copy is shown
  // straight away either way.
  const row = toRow(change);
  const owner = profile.id;
  if (owner && photoChanged) {
    const uri = change.avatarUri;
    if (!uri) row.avatar_path = null;
    else if (isLocal(uri)) uploadAvatar(owner, uri);
  }
  if (owner && Object.keys(row).length) {
    supabase.from('profiles').update(row).eq('id', owner).then(({ error }) => {
      if (error) {
        console.warn('Profile not saved', error.message);
        showToast(suspendedOr(error, t().editProfile.changeNotSaved));
        // Who sees the shelf is not shown as changed when it was not.
        if (profile.id === owner && change.libraryVisibility !== undefined) {
          const back = undoRefused(profile, before, { libraryVisibility: change.libraryVisibility });
          if (back) {
            profile = { ...profile, ...back };
            save();
          }
        }
      }
    });
  }
  save();
}

// Saves the profile page's edits and waits for the account to take them,
// so a refused save is said, not hidden. Nothing changes on failure, and the
// reason comes back; null means saved. A new photo goes up afterwards.
export async function saveProfile(change: Partial<Profile>): Promise<string | null> {
  const owner = profile.id;
  if (!owner) return t().editProfile.notLoaded;
  const photoChanged = 'avatarUri' in change && change.avatarUri !== profile.avatarUri;
  const row = toRow(change);
  if (photoChanged && !change.avatarUri) row.avatar_path = null;
  if (Object.keys(row).length) {
    const { error } = await supabase.from('profiles').update(row).eq('id', owner);
    if (error) {
      // Taken by someone else since the check.
      if (error.code === '23505') return t().editProfile.handleTaken(change.handle ?? '');
      return t().editProfile.notSaved;
    }
  }
  if (profile.id !== owner) return null;
  profile = { ...profile, ...change };
  save();
  if (photoChanged && change.avatarUri && isLocal(change.avatarUri)) uploadAvatar(owner, change.avatarUri);
  return null;
}

// Swaps the profile for the signed-in reader's: the device's copy first,
// then the account's. Signed out, the profile is empty.
// The reader's language as the server holds it, for the texts it writes
// (pushes, the inbox). Null until read, and while the column is not in the
// database yet (docs/taslak/dil.sql): then nothing is sent.
let serverLanguage: string | null = null;

function sendLanguage(userId: string) {
  const language = currentLanguage();
  if (!serverLanguage || serverLanguage === language) return;
  serverLanguage = language;
  void supabase
    .from('profiles')
    .update({ language })
    .eq('id', userId)
    .then(({ error }) => {
      if (error) serverLanguage = null;
      // The database has just written the inbox again in this language.
      else void refreshInbox();
    });
}

export function useServerProfile(userId: string | null) {
  const language = useLanguage();
  useEffect(() => {
    if (userId) sendLanguage(userId);
  }, [userId, language]);

  useEffect(() => {
    if (!userId) {
      profile = initial;
      serverLanguage = null;
      listeners.forEach((listener) => listener());
      return;
    }
    profile = load(userId);
    listeners.forEach((listener) => listener());
    let current = true;
    supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
      .then(({ data }) => {
        if (!current || !data) return;
        // A photo picked here that has not reached the account yet stays,
        // and goes up now, rather than being replaced by the empty one. A
        // browser's blob address dies with the page, so that one cannot.
        const local = profile.avatarUri;
        const waiting = local && isLocal(local) && !local.startsWith('blob:') ? local : undefined;
        profile = {
          ...profile,
          id: userId,
          name: data.name || profile.name,
          handle: data.handle ?? '',
          bio: data.bio ?? '',
          goal: data.goal ?? 24,
          monthlyGoal: (data.monthly_goal as number | null | undefined) ?? null,
          avatarUri: waiting ?? (data.avatar_path ? avatarUrl(data.avatar_path) : undefined),
          notifications: {
            notes: data.notify_notes,
            friends: data.notify_friends,
            reminders: data.notify_reminders,
          },
          notifyChat: (data.notify_chat as boolean | undefined) ?? true,
          libraryVisibility: (data.library_visibility as LibraryVisibility | undefined) ?? 'private',
          // Until the column is in the database, the phone's own choice stands.
          bookplate: data.bookplate ? bookplateFrom(data.bookplate) : profile.bookplate,
        };
        save();
        if (waiting) uploadAvatar(userId, waiting);
        serverLanguage = typeof data.language === 'string' ? data.language : null;
        sendLanguage(userId);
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
  if (handle.length < 3) return t().editProfile.handleTooShort;
  if (handle.length > 20) return t().editProfile.handleTooLong;
  if (!/^[a-z0-9._]+$/.test(handle)) return t().editProfile.handleCharacters;
  return null;
}
