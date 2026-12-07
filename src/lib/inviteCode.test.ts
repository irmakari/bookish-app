/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { inviteCodeFrom } from '@/lib/inviteCode';

describe('inviteCodeFrom', () => {
  it('keeps a typed code, in capitals', () => {
    assert.equal(inviteCodeFrom('4f7a'), '4F7A');
    assert.equal(inviteCodeFrom('4f7a1c2e'), '4F7A1C2E');
  });

  it('drops spaces and dashes and stops at eight', () => {
    assert.equal(inviteCodeFrom(' 4F7A-1C2E '), '4F7A1C2E');
    assert.equal(inviteCodeFrom('4F7A1C2E9'), '4F7A1C2E');
  });

  it('finds the code in the invite link', () => {
    assert.equal(inviteCodeFrom('bookish:///club/join?code=c6fdc39c'), 'C6FDC39C');
    assert.equal(inviteCodeFrom('https://example.com/x?a=1&code=C6FDC39C'), 'C6FDC39C');
  });

  it('finds the code in the whole invite message', () => {
    const message =
      '“Salı okurları” kitap kulübüne gel, birlikte okuyalım: bookish:///club/join?code=C6FDC39C\nDavet kodu: C6FDC39C';
    assert.equal(inviteCodeFrom(message), 'C6FDC39C');
    assert.equal(inviteCodeFrom('Davet kodu: 4F7A1C2E'), '4F7A1C2E');
    assert.equal(inviteCodeFrom('Invite code: 4f7a1c2e'), '4F7A1C2E');
  });

  it('does not take a word for the code', () => {
    // No eight-letter code-like word: the first eight letters, as typed.
    assert.equal(inviteCodeFrom('kitap kulübü'), 'KITAPKUL');
  });
});
