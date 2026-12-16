/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  afterAnswer,
  enqueue,
  isRetryable,
  mayReplace,
  type Op,
  outboxKey,
  readOutbox,
  tellAnswer,
  writeOutbox,
} from '@/features/library/outbox';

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
    // libraryStore.ts says so when the phone cannot read a picture it still has.
    assert.ok(!isRetryable(new Error('Picture could not be read on the phone')));
  });

  it('keeps writes the server or its gateway could not take just then', () => {
    // A gateway's own page: no code, only the status says so.
    assert.ok(isRetryable({ message: '<html><title>502 Bad Gateway</title></html>' }, 502));
    assert.ok(isRetryable({ message: '<html>504 Gateway Time-out</html>' }, 504));
    assert.ok(isRetryable({ message: 'Too Many Requests' }, 429));
    // PostgREST still loading the schema, or out of connections.
    assert.ok(isRetryable({ message: 'Could not query the database for the schema cache', code: 'PGRST002' }, 503));
    assert.ok(isRetryable({ message: 'Timed out acquiring connection from connection pool.', code: 'PGRST003' }));
    // Storage and edge functions carry the status on the error.
    assert.ok(isRetryable({ name: 'StorageApiError', message: 'Service Unavailable', statusCode: '503' }));
    assert.ok(isRetryable({ name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { status: 503 } }));
  });

  it('lets go of the server\'s own errors, so one write cannot hold up the rest for good', () => {
    assert.ok(!isRetryable({ message: 'Internal Server Error' }, 500));
    assert.ok(!isRetryable({ message: 'new row violates row-level security policy', code: '42501' }, 403));
    assert.ok(!isRetryable({ name: 'StorageApiError', message: 'Payload too large', statusCode: '413' }));
    assert.ok(!isRetryable({ name: 'FunctionsHttpError', message: 'Edge Function returned a non-2xx status code', context: { status: 500 } }));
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

const offline = { message: 'Error: fetch failed: UnexpectedException: Sunucuya bağlanamadı.', code: '' };
const refused = { message: 'new row violates row-level security policy', code: '42501' };

describe('afterAnswer', () => {
  it('keeps a write that never reached the server, with the ones behind it', () => {
    const ops = [shelf('a', 'dune'), op('n')];
    const answered = afterAnswer(ops, ops[0], offline);
    assert.equal(answered.waiting, true);
    assert.deepEqual(answered.ops, ops);
  });

  it('takes off a write the server took, or refused', () => {
    const ops = [shelf('a', 'dune'), op('n')];
    assert.deepEqual(afterAnswer(ops, ops[0], null), { ops: [ops[1]], waiting: false });
    assert.deepEqual(afterAnswer(ops, ops[0], refused), { ops: [ops[1]], waiting: false });
  });

  it('keeps a write the gateway turned away for a moment', () => {
    const ops = [shelf('a', 'dune')];
    assert.equal(afterAnswer(ops, ops[0], { message: '<html>503</html>' }, 503).waiting, true);
    assert.equal(afterAnswer(ops, ops[0], { message: 'Internal Server Error' }, 500).waiting, false);
  });

  it('leaves the outbox alone if the write is no longer first', () => {
    const ops = [op('b')];
    assert.deepEqual(afterAnswer(ops, op('a'), null).ops, ops);
  });

  it('keeps an offline change across a restart until it is sent', () => {
    const store = memory();
    let ops = enqueue([], shelf('a', 'dune'), sameEntry);
    ops = afterAnswer(ops, ops[0], offline).ops;
    writeOutbox('u1', ops, store);
    // The app is closed and opened again.
    const reopened = readOutbox('u1', store);
    assert.deepEqual(reopened, ops);
    writeOutbox('u1', afterAnswer(reopened, reopened[0], null).ops, store);
    assert.deepEqual(readOutbox('u1', store), []);
  });

  it('keeps one account\'s waiting changes away from another', () => {
    const store = memory();
    writeOutbox('u1', [shelf('a', 'dune')], store);
    assert.deepEqual(readOutbox('u2', store), []);
    writeOutbox('u2', [], store);
    assert.equal(readOutbox('u1', store).length, 1);
  });
});

describe('mayReplace', () => {
  it('lets a read replace the phone\'s copy when nothing changed meanwhile', () => {
    assert.ok(mayReplace(4, 4, 0));
  });

  it('keeps the phone\'s copy when a change was made while the account was read', () => {
    assert.ok(!mayReplace(4, 5, 0));
  });

  it('keeps the phone\'s copy while a change is still waiting to be sent', () => {
    assert.ok(!mayReplace(4, 4, 1));
  });
});

describe('tellAnswer', () => {
  const fresh = { saidAt: 0, waitingSaid: false };
  const asked = (id: string, n: number, quiet = false): Op => ({ id, kind: 'shelf', args: {}, asked: n, quiet });

  it('says once that changes wait on the phone', () => {
    const first = tellAnswer(asked('a', 1), { waiting: true, failed: true }, fresh, 2);
    assert.equal(first.say, 'waiting');
    assert.equal(tellAnswer(asked('a', 1), { waiting: true, failed: true }, first.told, 2).say, null);
  });

  it('still says a change kept offline was then refused', () => {
    // Two changes made offline; the reader is told they wait.
    const kept = tellAnswer(asked('a', 1), { waiting: true, failed: true }, fresh, 2).told;
    // Back online, the server turns the first away for good.
    const refused = tellAnswer(asked('a', 1), { waiting: false, failed: true }, kept, 2);
    assert.equal(refused.say, 'failed');
    // The second, asked together with it, is not said again.
    assert.equal(tellAnswer(asked('b', 2), { waiting: false, failed: true }, refused.told, 2).say, null);
  });

  it('says a later refusal again', () => {
    const once = tellAnswer(asked('a', 1), { waiting: false, failed: true }, fresh, 1).told;
    assert.equal(tellAnswer(asked('b', 2), { waiting: false, failed: true }, once, 2).say, 'failed');
  });

  it('says nothing of a write that was saved, or of a quiet one', () => {
    assert.equal(tellAnswer(asked('a', 1), { waiting: false, failed: false }, fresh, 1).say, null);
    assert.equal(tellAnswer(asked('a', 1, true), { waiting: false, failed: true }, fresh, 1).say, null);
    assert.equal(tellAnswer(asked('a', 1, true), { waiting: true, failed: true }, fresh, 1).say, null);
  });
});
