/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { forgetLocalCopies, keysToForget, leavesThisPhone } from '@/features/auth/localCopies';

const me = '3f2b8c1e-1d2a-4c3b-9a8f-0123456789ab';
const other = '9a8f0123-4c3b-1d2a-3f2b-8c1e456789ab';

const keys = [
  `bookish.library.${me}`,
  `bookish.social.${me}`,
  `bookish.avatar.${me}`,
  `bookish.library.${other}`,
  'bookish.percentBooks',
  'bookish.wiped',
  'bookish.onboarded',
  'bookish.codeSends.signup.leyla@example.com',
  `sb-project-auth-token`,
];

describe('keysToForget', () => {
  it('takes every account’s copies and the small choices kept without an id', () => {
    // Another account's copies go too: left from before this cleaned up.
    assert.deepEqual(keysToForget(keys, false), [
      `bookish.library.${me}`,
      `bookish.social.${me}`,
      `bookish.avatar.${me}`,
      `bookish.library.${other}`,
      'bookish.percentBooks',
      'bookish.wiped',
    ]);
  });

  it('leaves the onboarding mark, the session and app-wide choices alone', () => {
    const left = keys.filter((key) => !keysToForget(keys, true).includes(key));
    assert.deepEqual(left, ['bookish.onboarded', 'sb-project-auth-token']);
    assert.deepEqual(keysToForget(['bookish.language', 'bookish.theme', 'bookish.reminderTime', 'bookish.library.not-an-id'], true), []);
  });

  it('takes the code cooldowns only when the account is deleted', () => {
    assert.ok(!keysToForget(keys, false).includes('bookish.codeSends.signup.leyla@example.com'));
    assert.ok(keysToForget(keys, true).includes('bookish.codeSends.signup.leyla@example.com'));
  });
});

describe('forgetLocalCopies', () => {
  it('removes them from the store', () => {
    const items = new Map(keys.map((key) => [key, '{}']));
    const store = {
      get length() {
        return items.size;
      },
      key: (index: number) => [...items.keys()][index] ?? null,
      removeItem: (key: string) => void items.delete(key),
    };
    forgetLocalCopies(true, store);
    assert.deepEqual([...items.keys()], ['bookish.onboarded', 'sb-project-auth-token']);
  });

  it('keeps going when the store cannot be read', () => {
    const store = {
      get length(): number {
        throw new Error('locked');
      },
      key: () => null,
      removeItem: () => {},
    };
    assert.doesNotThrow(() => forgetLocalCopies(false, store));
  });
});

describe('leavesThisPhone', () => {
  it('forgets on every sign-out, the offline one included', () => {
    assert.ok(leavesThisPhone('SIGNED_OUT'));
  });

  it('keeps the copy at launch, on a refreshed token and on signing in', () => {
    for (const event of ['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED', 'PASSWORD_RECOVERY']) {
      assert.ok(!leavesThisPhone(event), event);
    }
  });
});
