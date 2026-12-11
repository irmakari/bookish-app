/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { catalogueWrites, fromSearch, unknownSearchIds } from '@/features/library/catalogue';

const book = (id: string) => ({ id });

describe('catalogueWrites', () => {
  it('saves nothing again for a search book the catalogue already holds', () => {
    // The regression: re-saving a shelved search book used to fall back to a
    // direct insert, which the database now refuses.
    const plan = catalogueWrites([book('isbn-9780000000001')], new Set(['isbn-9780000000001']));
    assert.deepEqual(plan, { viaSearch: [], direct: [] });
  });

  it('sends new search books through book-search, never directly', () => {
    const plan = catalogueWrites([book('isbn-1'), book('gb-abc'), book('ol-OL1W')], new Set());
    assert.deepEqual(plan.viaSearch.map((b) => b.id), ['isbn-1', 'gb-abc', 'ol-OL1W']);
    assert.deepEqual(plan.direct, []);
  });

  it('writes hand-added and imported books directly', () => {
    const plan = catalogueWrites([book('3f1c2a9e-0000-4000-8000-000000000001'), book('goodreads-42')], new Set());
    assert.deepEqual(plan.direct.map((b) => b.id), ['3f1c2a9e-0000-4000-8000-000000000001', 'goodreads-42']);
    assert.deepEqual(plan.viaSearch, []);
  });

  it('takes each book once', () => {
    const plan = catalogueWrites([book('isbn-1'), book('isbn-1'), book('x'), book('x')], new Set());
    assert.equal(plan.viaSearch.length, 1);
    assert.equal(plan.direct.length, 1);
  });
});

describe('unknownSearchIds', () => {
  it('asks only about search books not known yet', () => {
    assert.deepEqual(unknownSearchIds([book('isbn-1'), book('isbn-2'), book('isbn-1'), book('uuid')], new Set(['isbn-2'])), ['isbn-1']);
  });

  it('knows the search prefixes', () => {
    assert.ok(fromSearch('isbn-1') && fromSearch('gb-1') && fromSearch('ol-1'));
    assert.ok(!fromSearch('goodreads-1') && !fromSearch('isbnish') && !fromSearch('book-isbn-1'));
  });
});
