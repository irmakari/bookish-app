/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { countsAsRated } from '@/lib/rated';

describe('countsAsRated', () => {
  it('counts finished and set-aside books with stars', () => {
    assert.equal(countsAsRated({ status: 'read', rating: 4 }), true);
    assert.equal(countsAsRated({ status: 'dnf', rating: 2 }), true);
  });

  it('leaves out books being read or waiting, even with old stars', () => {
    assert.equal(countsAsRated({ status: 'reading', rating: 5 }), false);
    assert.equal(countsAsRated({ status: 'tbr', rating: 3 }), false);
  });

  it('leaves out books without stars', () => {
    assert.equal(countsAsRated({ status: 'read' }), false);
    assert.equal(countsAsRated({ status: 'read', rating: null }), false);
  });
});
