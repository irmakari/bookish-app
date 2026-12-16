import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dropById, undoRefused } from '@/lib/optimistic';

describe('dropById', () => {
  const lists = { post: [{ id: 'a' }, { id: 'b' }], other: [{ id: 'b' }] };

  it('takes the refused item out of its own list only', () => {
    assert.deepEqual(dropById(lists, 'post', 'b'), { post: [{ id: 'a' }], other: [{ id: 'b' }] });
  });

  it('gives the same lists back when the item is not there', () => {
    assert.equal(dropById(lists, 'post', 'x'), lists);
    assert.equal(dropById(lists, 'missing', 'a'), lists);
  });
});

describe('undoRefused', () => {
  type Settings = { visibility: string; goal: number };
  const before: Settings = { visibility: 'private', goal: 10 };

  it('puts a refused change back as it was', () => {
    const shown = { ...before, visibility: 'public' };
    assert.deepEqual(undoRefused(shown, before, { visibility: 'public' }), { visibility: 'private' });
  });

  it('keeps a later change the reader made while the first was on its way', () => {
    const shown = { ...before, visibility: 'friends' };
    assert.equal(undoRefused(shown, before, { visibility: 'public' }), null);
  });

  it('leaves what the change did not touch', () => {
    const shown = { visibility: 'public', goal: 12 };
    assert.deepEqual(undoRefused(shown, before, { visibility: 'public' }), { visibility: 'private' });
  });
});
