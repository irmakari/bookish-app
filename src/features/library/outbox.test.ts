/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { enqueue, isRetryable, type Op, outboxKey, readOutbox, writeOutbox } from '@/features/library/outbox';

const memory = () => {
  const items = new Map<string, string>();
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
};

const op = (id: string, kind = 'note', args: unknown = {}): Op => ({ id, kind, args, asked: 1 });
const shelf = (id: string, bookId: string, quiet = false): Op => ({ id, kind: 'shelf', args: { bookId }, asked: 1, quiet });
const sameEntry = (a: Op, b: Op) =>
  a.kind === 'shelf' && b.kind === 'shelf' && (a.args as { bookId: string }).bookId === (b.args as { bookId: string }).bookId;

describe('isRetryable', () => {
  it('keeps writes that never reached the server', () => {
    // PostgREST, when fetch itself fails (status 0, no code).
    assert.ok(isRetryable({ message: 'TypeError: Network request failed', code: '' }));
    assert.ok(isRetryable({ message: 'TypeError: Failed to fetch', code: '' }));
    assert.ok(isRetryable({ message: 'AbortError: Aborted', code: '' }));
    assert.ok(isRetryable(new TypeError('Network request failed')));
    // Expo's fetch, whose message goes on in the phone's language.
    assert.ok(isRetryable({ message: 'Error: fetch failed: UnexpectedException: Sunucuya bağlanamadı. (at ExpoModulesCore/Promise.swift:56)', code: '' }));
    // Storage and edge functions say so by name.
    assert.ok(isRetryable({ name: 'StorageUnknownError', message: 'Network request failed' }));
    assert.ok(isRetryable({ name: 'FunctionsFetchError', message: 'Failed to send a request to the Edge Function' }));
    assert.ok(isRetryable({ name: 'FunctionsRelayError', message: 'Relay Error invoking the Edge Function' }));
  });

  it('keeps writes refused only because the sign-in ran out offline', () => {
    assert.ok(isRetryable({ message: 'JWT expired', code: 'PGRST303' }));
    assert.ok(isRetryable({ message: 'JWT expired', code: 'PGRST301' }));
  });

  it('lets go of what the server answered', () => {
    assert.ok(!isRetryable({ message: 'new row violates row-level security policy', code: '42501' }));
    assert.ok(!isRetryable({ message: 'Account suspended', code: 'P0001' }));
    assert.ok(!isRetryable({ message: 'duplicate key value violates unique constraint', code: '23505' }));
    assert.ok(!isRetryable({ name: 'StorageApiError', message: 'The resource already exists', statusCode: '409' }));
    assert.ok(!isRetryable({ name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code' }));
    assert.ok(!isRetryable({ message: 'Picture no longer on the phone: file:///x.jpg' }));
  });

  it('lets go of anything that is not an error', () => {
    assert.ok(!isRetryable(null));
    assert.ok(!isRetryable(undefined));
    assert.ok(!isRetryable('Network request failed'));
  });
});

describe('outbox on the phone', () => {
  it('keeps the writes under the account, and comes back the same', () => {
    const store = memory();
    const ops = [op('a'), shelf('b', 'dune')];
    writeOutbox('u1', ops, store);
    assert.ok(store.items.has(outboxKey('u1')));
    assert.deepEqual(readOutbox('u1', store), ops);
    assert.deepEqual(readOutbox('u2', store), []);
  });

  it('leaves nothing behind once everything is sent', () => {
    const store = memory();
    writeOutbox('u1', [op('a')], store);
    writeOutbox('u1', [], store);
    assert.equal(store.items.size, 0);
  });

  it('is taken by sign-out with the rest of the account', () => {
    // localCopies.ts removes `bookish.<what>.<account id>`.
    assert.match(outboxKey('0f8fad5b-d9cb-469f-a165-70867728950e'), /^bookish\..+\.[0-9a-f-]{36}$/);
  });

  it('reads nothing from a damaged copy', () => {
    const store = memory();
    store.setItem(outboxKey('u1'), '{not json');
    assert.deepEqual(readOutbox('u1', store), []);
    store.setItem(outboxKey('u1'), JSON.stringify({ id: 'a' }));
    assert.deepEqual(readOutbox('u1', store), []);
    store.setItem(outboxKey('u1'), JSON.stringify([op('a'), null, { id: 2, kind: 'x' }, { kind: 'x' }]));
    assert.deepEqual(readOutbox('u1', store), [op('a')]);
  });
});

describe('enqueue', () => {
  it('adds to the end, in order', () => {
    const ops = enqueue(enqueue([], op('a'), sameEntry), op('b'), sameEntry);
    assert.deepEqual(ops.map((o) => o.id), ['a', 'b']);
  });

  it('lets a newer copy of an entry replace one waiting at the end', () => {
    const ops = enqueue([op('a'), shelf('b', 'dune')], shelf('c', 'dune'), sameEntry);
    assert.deepEqual(ops.map((o) => o.id), ['a', 'c']);
  });

  it('never replaces the first, which may be on its way', () => {
    const ops = enqueue([shelf('a', 'dune')], shelf('b', 'dune'), sameEntry);
    assert.deepEqual(ops.map((o) => o.id), ['a', 'b']);
  });

  it('keeps the order around other writes and other books', () => {
    const afterNote = enqueue([op('x'), shelf('a', 'dune'), op('n')], shelf('b', 'dune'), sameEntry);
    assert.deepEqual(afterNote.map((o) => o.id), ['x', 'a', 'n', 'b']);
    const otherBook = enqueue([op('x'), shelf('a', 'dune')], shelf('b', 'emma'), sameEntry);
    assert.deepEqual(otherBook.map((o) => o.id), ['x', 'a', 'b']);
  });

  it('is said if either of the two was asked for', () => {
    const [, merged] = enqueue([op('x'), shelf('a', 'dune', false)], shelf('b', 'dune', true), sameEntry);
    assert.equal(merged.quiet, false);
    const [, quiet] = enqueue([op('x'), shelf('a', 'dune', true)], shelf('b', 'dune', true), sameEntry);
    assert.equal(quiet.quiet, true);
  });
});
