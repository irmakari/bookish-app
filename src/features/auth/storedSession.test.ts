/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Session } from '@supabase/supabase-js';

import { parseStoredSession, sessionAfter } from '@/features/auth/storedSession';

const kept = { access_token: 'old', refresh_token: 'again', user: { id: '3f2b8c1e-1d2a-4c3b-9a8f-0123456789ab' } } as Session;
const renewed = { ...kept, access_token: 'new' } as Session;

describe('parseStoredSession', () => {
  it('reads the session the phone kept', () => {
    assert.deepEqual(parseStoredSession(JSON.stringify(kept)), kept);
  });

  it('is nobody when nothing is kept, or what is kept cannot be read', () => {
    assert.equal(parseStoredSession(null), null);
    assert.equal(parseStoredSession(''), null);
    assert.equal(parseStoredSession('{not json'), null);
    assert.equal(parseStoredSession('null'), null);
  });

  it('is nobody without a reader or a way to renew', () => {
    assert.equal(parseStoredSession(JSON.stringify({ access_token: 'old', refresh_token: 'again' })), null);
    assert.equal(parseStoredSession(JSON.stringify({ access_token: 'old', user: kept.user })), null);
  });
});

describe('sessionAfter', () => {
  it('takes the session Supabase hands over', () => {
    assert.equal(sessionAfter('INITIAL_SESSION', renewed, kept), renewed);
    assert.equal(sessionAfter('TOKEN_REFRESHED', renewed, kept), renewed);
  });

  it('stays signed in at launch when the session could not be renewed but is still kept', () => {
    assert.equal(sessionAfter('INITIAL_SESSION', null, kept), kept);
  });

  it('is signed out at launch when nothing is kept', () => {
    assert.equal(sessionAfter('INITIAL_SESSION', null, null), null);
  });

  it('is signed out on signing out, whatever is still kept', () => {
    assert.equal(sessionAfter('SIGNED_OUT', null, kept), null);
  });
});
