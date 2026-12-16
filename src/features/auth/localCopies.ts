// What the app keeps on this phone for its readers, so it opens without
// waiting for the server: their shelf, profile, clubs, lists and the rest,
// each under `bookish.<what>.<their id>`, and a few small choices kept
// without an id. Signing out or deleting the account takes them away, so
// whoever uses the phone next sees none of it. Every account's copies go,
// not only the one signing out: copies left by accounts that signed out
// before this was in place are gone too. The server keeps what it keeps;
// only the phone's copy goes. Changes not yet saved are the exception
// (WRITES below).

// Kept without the reader's id, but theirs all the same.
const UNKEYED = [
  'bookish.admin',
  'bookish.avatar',
  'bookish.boxNotice',
  'bookish.paintings',
  'bookish.percentBooks',
  'bookish.profile.v1',
  'bookish.wiped',
];

// The cooldowns for emailed codes, kept by email address. Only an account
// that is gone has no more use for them.
const CODE_SENDS = 'bookish.codeSends.';

type Store = Pick<Storage, 'key' | 'length' | 'removeItem'>;

// Whether an auth event means the account has left this phone. Supabase
// sends SIGNED_OUT when the session is dropped here, before it asks the
// server anything, so an offline sign-out counts too; nothing else does
// (the stored session at launch, a refreshed token, a new sign-in). It says
// nothing of why: the reader signing out and the server ending the session
// look the same. A sign-out the app asks for (features/auth/authApi.ts)
// forgets again, after it, what only that one may.
export function leavesThisPhone(event: string): boolean {
  return event === 'SIGNED_OUT';
}

// A reader's copy: `bookish.<what>.<an account id>`.
const PER_ACCOUNT = /^bookish\..+\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Changes made on the phone that have not reached the account: the ones
// still to send (features/library/outbox.ts) and the ones the server turned
// away, kept for the reader to send again (features/library/unsaved.ts).
// They are the reader's own work, not a copy of the account, so they stay
// when the account leaves the phone without the reader asking: the server
// ended the session, or the stored one was no good. They are sent once the
// same account signs in again; another account never reads them. Only
// signing out on purpose or deleting the account lets go of them, and only
// of that account's (`dropWritesOf`).
const WRITES = /^bookish\.(?:outbox|unsaved)\.(.+)$/;

// The keys to remove. `deleted` also takes the code cooldowns.
export function keysToForget(keys: string[], deleted: boolean, dropWritesOf: string | null = null): string[] {
  return keys.filter((key) => {
    if (!PER_ACCOUNT.test(key)) return UNKEYED.includes(key) || (deleted && key.startsWith(CODE_SENDS));
    const writes = WRITES.exec(key);
    return !writes || writes[1] === dropWritesOf;
  });
}

// The names of the picture files the writes still kept on the phone need,
// so they are not cleared with the other pictures the reader picked.
export function picturesKept(store: Pick<Storage, 'key' | 'length' | 'getItem'> = localStorage): Set<string> {
  const names = new Set<string>();
  try {
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (!key || !WRITES.test(key)) continue;
      for (const uri of (store.getItem(key) ?? '').match(/file:\/\/[^"\\]+/g) ?? []) {
        names.add(uri.slice(uri.lastIndexOf('/') + 1));
      }
    }
  } catch (error) {
    console.warn('Kept pictures not read', error instanceof Error ? error.message : error);
  }
  return names;
}

export function forgetLocalCopies(deleted = false, store: Store = localStorage, dropWritesOf: string | null = null) {
  try {
    const keys: string[] = [];
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key) keys.push(key);
    }
    keysToForget(keys, deleted, dropWritesOf).forEach((key) => store.removeItem(key));
  } catch (error) {
    console.warn('Local copies not removed', error instanceof Error ? error.message : error);
  }
}
