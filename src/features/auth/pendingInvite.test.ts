/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { invitePathFrom, keepInvite, takeInvite } from '@/features/auth/pendingInvite';

describe('invitePathFrom', () => {
  it('keeps club and challenge invites', () => {
    assert.equal(invitePathFrom('bookish:///club/join?code=c6fdc39c'), '/club/join?code=C6FDC39C');
    assert.equal(invitePathFrom('bookish://challenge/join?code=AB12CD34'), '/challenge/join?code=AB12CD34');
    assert.equal(invitePathFrom('bookish://club/join?from=share&code=ab12cd34'), '/club/join?code=AB12CD34');
  });

  it('ignores every other link', () => {
    assert.equal(invitePathFrom('bookish://club/123'), null);
    assert.equal(invitePathFrom('bookish://club/join'), null);
    assert.equal(invitePathFrom('bookish://admin?code=AB12CD34'), null);
    assert.equal(invitePathFrom('bookish://club/join?code=<script>'), null);
    assert.equal(invitePathFrom(null), null);
  });

  it('hands a kept invite over once', () => {
    keepInvite('bookish://club/join?code=AB12CD34');
    keepInvite('bookish://vitrin');
    assert.equal(takeInvite(), '/club/join?code=AB12CD34');
    assert.equal(takeInvite(), null);
  });
});
