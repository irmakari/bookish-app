// What the app keeps on this phone for its readers, so it opens without
// waiting for the server: their shelf, profile, clubs, lists and the rest,
// each under `bookish.<what>.<their id>`, and a few small choices kept
// without an id. Signing out or deleting the account takes them away, so
// whoever uses the phone next sees none of it. Every account's copies go,
// not only the one signing out: copies left by accounts that signed out
// before this was in place are gone too. The server keeps what it keeps;
// only the phone's copy goes.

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
// (the stored session at launch, a refreshed token, a new sign-in).
export function leavesThisPhone(event: string): boolean {
  return event === 'SIGNED_OUT';
}

// A reader's copy: `bookish.<what>.<an account id>`.
const PER_ACCOUNT = /^bookish\..+\.[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The keys to remove. `deleted` also takes the code cooldowns.
export function keysToForget(keys: string[], deleted: boolean): string[] {
  return keys.filter(
    (key) => PER_ACCOUNT.test(key) || UNKEYED.includes(key) || (deleted && key.startsWith(CODE_SENDS)),
  );
}

export function forgetLocalCopies(deleted = false, store: Store = localStorage) {
  try {
    const keys: string[] = [];
    for (let index = 0; index < store.length; index += 1) {
      const key = store.key(index);
      if (key) keys.push(key);
    }
    keysToForget(keys, deleted).forEach((key) => store.removeItem(key));
  } catch (error) {
    console.warn('Local copies not removed', error instanceof Error ? error.message : error);
  }
}
