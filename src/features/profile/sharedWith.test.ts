/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Challenge } from '@/features/challenges/challengeStore';
import type { Club } from '@/features/club/clubStore';
import { sharedBooks, sharedWith } from '@/features/profile/sharedWith';

const club = (id: string, members: string[]): Club => ({
  id,
  name: id,
  about: '',
  color: '#000',
  owner: members[0],
  inviteCode: '',
  maxMembers: 30,
  isPublic: false,
  members: members.map((userId, index) => ({ userId, role: index ? 'member' : 'owner' })),
  past: [],
});

const challenge = (id: string, members: string[], endsOn: string): Challenge => ({
  id,
  title: id,
  kind: 'books',
  target: 4,
  startsOn: '2026-12-01',
  endsOn,
  owner: members[0],
  inviteCode: '',
  members,
  pending: [],
});

describe('sharedWith', () => {
  const today = '2026-12-16';
  const clubs = [club('with-ada', ['me', 'ada']), club('without', ['me', 'can']), club('ada-founded', ['ada', 'me', 'can'])];
  const challenges = [
    challenge('running', ['me', 'ada'], '2026-12-31'),
    challenge('last-day', ['ada', 'me'], today),
    challenge('over', ['me', 'ada'], '2026-12-15'),
    challenge('alone', ['me'], '2026-12-31'),
  ];
  const ids = (other: string, reader: string | null = 'me') =>
    sharedWith(other, reader, clubs, challenges, today).map((item) => (item.kind === 'club' ? item.club.id : item.challenge.id));

  it('lists the clubs both are in, then the challenges still on', () => {
    assert.deepEqual(ids('ada'), ['with-ada', 'ada-founded', 'running', 'last-day']);
  });

  it('leaves out what the other reader is not in', () => {
    assert.deepEqual(ids('can'), ['without', 'ada-founded']);
    assert.deepEqual(ids('stranger'), []);
  });

  it('shows nothing on the reader’s own page or when signed out', () => {
    assert.deepEqual(ids('me'), []);
    assert.deepEqual(ids('ada', null), []);
  });
});

describe('sharedBooks', () => {
  const mine = {
    a: { status: 'read' },
    b: { status: 'reading' },
    c: { status: 'tbr' },
    d: { status: 'read' },
    e: { status: 'reading' },
    puzzle: { status: 'reading', hobby: true },
    onlyMine: { status: 'read' },
  };
  const theirs = { a: 'read', b: 'reading', c: 'read', d: 'reading', e: 'none', puzzle: 'reading', onlyTheirs: 'read' };

  it('keeps the books on both shelves, with where each reader is', () => {
    assert.deepEqual(sharedBooks(mine, theirs), [
      { bookId: 'b', mine: 'reading', theirs: 'reading' },
      { bookId: 'a', mine: 'read', theirs: 'read' },
      { bookId: 'd', mine: 'read', theirs: 'reading' },
      { bookId: 'c', mine: 'tbr', theirs: 'read' },
    ]);
  });

  it('is empty when their shelf is closed to the reader', () => {
    assert.deepEqual(sharedBooks(mine, {}), []);
  });
});
