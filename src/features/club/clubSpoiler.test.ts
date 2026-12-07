/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { clubLineAhead } from '@/features/club/clubSpoiler';
import type { Entry } from '@/features/library/libraryStore';

const entry = (status: Entry['status'], page: number) =>
  ({ status, page, notes: [], quotes: [], addedAt: '2026-12-01' }) as Entry;

describe('clubLineAhead', () => {
  const now = { id: 'cb2', bookId: 'animal-farm', status: 'current' as const };
  const before = { id: 'cb1', bookId: '1984', status: 'done' as const };
  const books = [now, before];
  const line = (clubBookId: string, page: number, userId = 'arı') => ({
    userId,
    page,
    clubBookId,
  });

  it('never seals the reader’s own lines', () => {
    assert.equal(clubLineAhead(line('cb2', 150, 'me'), books, 'me', {}), false);
  });

  it('seals a line further on in the current book', () => {
    assert.equal(
      clubLineAhead(line('cb2', 90), books, 'me', {
        'animal-farm': entry('reading', 60),
      }),
      true,
    );
    assert.equal(
      clubLineAhead(line('cb2', 50), books, 'me', {
        'animal-farm': entry('reading', 60),
      }),
      false,
    );
  });

  it('counts a member without the current book as on its first page', () => {
    assert.equal(clubLineAhead(line('cb2', 10), books, 'me', {}), true);
  });

  it('keeps sealing a finished club book for a member who did not get there', () => {
    assert.equal(
      clubLineAhead(line('cb1', 85), books, 'me', {
        '1984': entry('reading', 60),
      }),
      true,
    );
  });

  it('opens a finished club book once the reader finished it too, or never had it', () => {
    assert.equal(
      clubLineAhead(line('cb1', 85), books, 'me', {
        '1984': entry('read', 60),
      }),
      false,
    );
    assert.equal(clubLineAhead(line('cb1', 85), books, 'me', {}), false);
  });

  it('leaves lines about no book of the club open', () => {
    assert.equal(clubLineAhead({ userId: 'arı', page: 85 }, books, 'me', {}), false);
  });
});
