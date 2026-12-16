/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { forgetLocalCopies, picturesKept } from '@/features/auth/localCopies';
import { afterAnswer, type Op, readOutbox, writeOutbox } from '@/features/library/outbox';
import type { Entry, LoggedSession } from '@/features/library/libraryStore';
import {
  freshness,
  keepSafely,
  keepUnsaved,
  PICTURE_GONE,
  picturesOf,
  readUnsaved,
  sendAgain,
  settleRefusal,
  unsavedKey,
  whyRefused,
  withoutUnsaved,
  wordsOf,
  writeUnsaved,
} from '@/features/library/unsaved';

const me = '3f2b8c1e-1d2a-4c3b-9a8f-0123456789ab';
const other = '9a8f0123-4c3b-1d2a-3f2b-8c1e456789ab';

// The phone's store, as the app and the sign-out code both see it.
const phone = () => {
  const items = new Map<string, string>();
  return {
    items,
    get length() {
      return items.size;
    },
    key: (index: number) => [...items.keys()][index] ?? null,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
};

const note = (id: string, text = 'Sayfa 12’deki mektup her şeyi değiştiriyor'): Op => ({
  id,
  kind: 'note',
  args: { bookId: 'b1', noteId: `note-${id}`, page: 12, text, shared: false, legacy: false },
  asked: 1,
});
const photo = (id: string): Op => ({
  id,
  kind: 'photo',
  args: { bookId: 'b1', photoId: `photo-${id}`, uri: `file:///cache/ImagePicker/${id}.jpg`, placement: { x: 0 } },
  asked: 2,
});
const AT = '2026-12-16T18:00:00.000Z';
const serverError = { message: 'Internal Server Error', code: 'XX000' };

describe('a session the server ended', () => {
  it('keeps every account’s changes not saved yet, and only those', () => {
    const store = phone();
    writeOutbox(me, [note('a')], store);
    writeUnsaved(me, [{ op: note('b'), why: 'server', at: AT }], store);
    writeOutbox(other, [note('c')], store);
    store.setItem(`bookish.library.${me}`, '{}');
    // The auth listener's sign-out: no account named.
    forgetLocalCopies(false, store, null);
    assert.deepEqual([...store.items.keys()].sort(), [`bookish.outbox.${me}`, `bookish.outbox.${other}`, unsavedKey(me)].sort());
  });

  it('sends them when the same account signs in again, as they were', () => {
    const store = phone();
    writeOutbox(me, [note('a'), photo('p')], store);
    forgetLocalCopies(false, store, null);
    // Signing in opens the outbox of the account now signed in.
    assert.deepEqual(
      readOutbox(me, store).map((op) => [op.id, op.args]),
      [note('a'), photo('p')].map((op) => [op.id, op.args]),
    );
  });

  it('never gives them to another account signing in', () => {
    const store = phone();
    writeOutbox(me, [note('a')], store);
    writeUnsaved(me, [{ op: note('b'), why: 'server', at: AT }], store);
    forgetLocalCopies(false, store, null);
    assert.deepEqual(readOutbox(other, store), []);
    assert.deepEqual(readUnsaved(other, store), []);
  });

  it('keeps the pictures those changes still need, and no other', () => {
    const store = phone();
    writeOutbox(me, [photo('p')], store);
    writeUnsaved(other, [{ op: photo('q'), why: 'server', at: AT }], store);
    store.setItem(`bookish.library.${me}`, JSON.stringify({ cover: 'file:///cache/ImagePicker/old.jpg' }));
    forgetLocalCopies(false, store, null);
    assert.deepEqual([...picturesKept(store)].sort(), ['p.jpg', 'q.jpg']);
  });
});

describe('signing out on purpose, or deleting the account', () => {
  it('lets go of that account’s changes, which the reader was warned of', () => {
    const store = phone();
    writeOutbox(me, [note('a')], store);
    writeUnsaved(me, [{ op: note('b'), why: 'server', at: AT }], store);
    forgetLocalCopies(false, store, me);
    assert.deepEqual(readOutbox(me, store), []);
    assert.deepEqual(readUnsaved(me, store), []);
  });

  it('leaves another account’s changes kept from a session the server ended', () => {
    const store = phone();
    writeOutbox(me, [note('a')], store);
    writeOutbox(other, [note('c')], store);
    writeUnsaved(other, [{ op: note('d'), why: 'refused', at: AT }], store);
    forgetLocalCopies(false, store, me);
    assert.equal(readOutbox(other, store).length, 1);
    assert.equal(readUnsaved(other, store).length, 1);
  });

  it('deleting the account takes its changes and its code cooldowns', () => {
    const store = phone();
    writeOutbox(me, [note('a')], store);
    writeUnsaved(me, [{ op: note('b'), why: 'server', at: AT }], store);
    store.setItem('bookish.codeSends.signup.leyla@example.com', '[]');
    forgetLocalCopies(true, store, me);
    assert.deepEqual([...store.items.keys()], []);
  });
});

describe('a change the server turned away', () => {
  it('is taken off the outbox and kept apart, with why', () => {
    const store = phone();
    const ops = [note('a'), note('b')];
    const answered = afterAnswer(ops, ops[0], serverError, 500);
    assert.equal(answered.waiting, false);
    assert.deepEqual(answered.ops.map((op) => op.id), ['b']);
    writeUnsaved(me, keepUnsaved([], ops[0], whyRefused(serverError, 500), AT), store);
    assert.deepEqual(readUnsaved(me, store), [{ op: ops[0], why: 'server', at: AT }]);
  });

  it('is still there when the app starts again', () => {
    const store = phone();
    writeUnsaved(me, [{ op: note('a'), why: 'server', at: AT }], store);
    // A new start reads the same store afresh.
    const again = readUnsaved(me, store);
    assert.equal(again.length, 1);
    assert.equal(wordsOf(again[0].op), 'Sayfa 12’deki mektup her şeyi değiştiriyor');
  });

  it('is read only under the account it belongs to', () => {
    const store = phone();
    writeUnsaved(me, [{ op: note('a'), why: 'server', at: AT }], store);
    assert.deepEqual(readUnsaved(other, store), []);
    assert.equal(store.getItem(unsavedKey(other)), null);
  });

  it('goes back as the same write, with the same ids', () => {
    const kept = { op: { ...note('a'), quiet: false }, why: 'server' as const, at: AT };
    const again = sendAgain(kept, 9);
    assert.equal(again.id, 'a');
    assert.deepEqual(again.args, note('a').args);
    assert.equal(again.asked, 9);
    assert.equal(again.quiet, false);
  });

  it('turned away again, is kept once, not twice', () => {
    let list = keepUnsaved([], note('a'), 'server', AT);
    list = keepUnsaved(list, note('a'), 'refused', '2026-12-16T19:00:00.000Z');
    assert.equal(list.length, 1);
    assert.equal(list[0].why, 'refused');
    assert.deepEqual(withoutUnsaved(list, 'a'), []);
  });

  it('is told apart: the server’s error, a refusal, a picture gone', () => {
    assert.equal(whyRefused(serverError, 500), 'server');
    assert.equal(whyRefused({ statusCode: '500', message: 'Internal' }), 'server');
    assert.equal(whyRefused(new Error('No such write: old')), 'server');
    assert.equal(whyRefused({ message: 'new row violates row-level security policy', code: '42501' }, 403), 'refused');
    assert.equal(whyRefused({ statusCode: '413', message: 'Payload too large' }), 'refused');
    assert.equal(whyRefused({ name: PICTURE_GONE, message: 'Picture no longer on the phone' }), 'picture');
    assert.equal(whyRefused(Object.assign(new Error('Picture could not be read on the phone'), { name: PICTURE_GONE })), 'picture');
  });

  it('a picture is named, so its being gone can be checked, and it is not cleared', () => {
    assert.deepEqual(picturesOf(photo('p')), ['file:///cache/ImagePicker/p.jpg']);
    assert.deepEqual(picturesOf(note('a')), []);
    assert.equal(wordsOf(photo('p')), null);
  });
});

// A phone whose storage takes nothing more: writing throws.
const fullPhone = () => {
  const store = phone();
  return { ...store, items: store.items, setItem: () => { throw new Error('database or disk is full'); } };
};
// One that says nothing but keeps nothing.
const forgetfulPhone = () => {
  const store = phone();
  return { ...store, items: store.items, setItem: () => {} };
};

describe('keeping a refused change apart, when the phone cannot', () => {
  it('reads it back before it counts as kept', () => {
    const store = phone();
    assert.deepEqual(keepSafely(me, [], note('a'), 'server', AT, store), [{ op: note('a'), why: 'server', at: AT }]);
    assert.equal(keepSafely(me, [], note('a'), 'server', AT, fullPhone()), null);
    assert.equal(keepSafely(me, [], note('a'), 'server', AT, forgetfulPhone()), null);
  });

  it('takes it off the outbox only once it is kept', () => {
    const store = phone();
    writeOutbox(me, [note('a'), note('b')], store);
    const ops = readOutbox(me, store);
    const settled = settleRefusal(me, ops, [], ops[0], 'server', AT, store);
    assert.equal(settled.parked, false);
    assert.deepEqual(readOutbox(me, store).map((op) => op.id), ['b']);
    assert.deepEqual(readUnsaved(me, store).map((item) => item.op.id), ['a']);
  });

  it('when storage fails, leaves the outbox as it was, the change first in it', () => {
    const items = new Map<string, string>();
    const store = { ...fullPhone(), items, getItem: (key: string) => items.get(key) ?? null };
    items.set(`bookish.outbox.${me}`, JSON.stringify([note('a'), note('b')]));
    const ops = readOutbox(me, store);
    const settled = settleRefusal(me, ops, [], ops[0], 'server', AT, store);
    assert.equal(settled.parked, true);
    assert.equal(settled.ops, ops);
    assert.deepEqual(settled.unsaved, []);
    // As the app finds it on its next start.
    assert.deepEqual(readOutbox(me, store).map((op) => op.id), ['a', 'b']);
  });

  it('when storage only pretends to write, leaves the outbox too', () => {
    const store = forgetfulPhone();
    store.items.set(`bookish.outbox.${me}`, JSON.stringify([note('a')]));
    const ops = readOutbox(me, store);
    assert.equal(settleRefusal(me, ops, [], ops[0], 'refused', AT, store).parked, true);
    assert.deepEqual(readOutbox(me, store).map((op) => op.id), ['a']);
  });

  it('once the phone has room again, keeps it and moves on', () => {
    const store = phone();
    writeOutbox(me, [note('a'), note('b')], store);
    const ops = readOutbox(me, store);
    assert.equal(settleRefusal(me, ops, [], ops[0], 'server', AT, fullPhone()).parked, true);
    const later = settleRefusal(me, ops, [], ops[0], 'server', AT, store);
    assert.equal(later.parked, false);
    assert.deepEqual(later.ops.map((op) => op.id), ['b']);
  });
});

const entry = (fields: Partial<Entry> = {}): Entry => ({
  status: 'reading',
  page: 40,
  notes: [{ id: 'note-a', page: 12, text: 'İlk hâli', createdAt: AT }],
  quotes: [{ id: 'quote-a', page: 3, text: 'Bir alıntı', createdAt: AT }],
  addedAt: '2026-12-01',
  ...fields,
});
const library = (entries: Record<string, Entry>, sessions: LoggedSession[] = []) => ({ entries, sessions });
const kept = (kind: string, args: unknown): Op => ({ id: 'k', kind, args, asked: 1 });

describe('sending a kept change again over what the phone shows now', () => {
  it('a book’s entry: safe while it is as the change left it', () => {
    const shelf = kept('shelf', { bookId: 'b1', entry: { status: 'reading', page: 40, addedAt: '2026-12-01', touchedAt: '2026-12-02' } });
    assert.equal(freshness(shelf, library({ b1: entry({ touchedAt: '2026-12-16' }) })), 'same');
    // Read on, finished, or taken off the shelf since.
    assert.equal(freshness(shelf, library({ b1: entry({ page: 120 }) })), 'changed');
    assert.equal(freshness(shelf, library({ b1: entry({ status: 'read', finishedAt: '2026-12-10' }) })), 'changed');
    assert.equal(freshness(shelf, library({})), 'changed');
  });

  it('an import: changed if any of its books is', () => {
    const many = kept('import', { books: [{ id: 'b1' }, { id: 'b2' }], entries: [{ status: 'reading', page: 40 }, { status: 'reading', page: 40 }] });
    assert.equal(freshness(many, library({ b1: entry(), b2: entry() })), 'same');
    assert.equal(freshness(many, library({ b1: entry(), b2: entry({ status: 'tbr' }) })), 'changed');
  });

  it('a note or a quote: safe while its words are the ones on the phone', () => {
    const same = kept('note', { bookId: 'b1', noteId: 'note-a', page: 12, text: 'İlk hâli', shared: false });
    assert.equal(freshness(same, library({ b1: entry() })), 'same');
    const older = kept('note', { bookId: 'b1', noteId: 'note-a', page: 12, text: 'Daha eski hâli', shared: false });
    assert.equal(freshness(older, library({ b1: entry() })), 'changed');
    const gone = kept('note', { bookId: 'b1', noteId: 'note-z', page: 1, text: 'Yok artık', shared: false });
    assert.equal(freshness(gone, library({ b1: entry() })), 'changed');
    assert.equal(freshness(kept('quote', { bookId: 'b1', quoteId: 'quote-a', page: 3, text: 'Bir alıntı' }), library({ b1: entry() })), 'same');
    assert.equal(freshness(kept('quote', { bookId: 'b1', quoteId: 'quote-a', page: 3, text: 'Eski' }), library({ b1: entry() })), 'changed');
  });

  it('a reading session: a new one is always safe, a change to one only while it is unchanged', () => {
    assert.equal(freshness(kept('session', { session: { id: 's1', pages: 10 } }), library({})), 'same');
    const sessions: LoggedSession[] = [{ id: 's1', date: '2026-12-16', bookId: 'b1', pages: 25, minutes: 30 }];
    assert.equal(freshness(kept('room reading', { sessionId: 's1', pages: 25, mood: null }), library({}, sessions)), 'same');
    assert.equal(freshness(kept('room reading', { sessionId: 's1', pages: 12, mood: null }), library({}, sessions)), 'changed');
  });

  it('taking something away: only while it is not there again', () => {
    assert.equal(freshness(kept('remove book', { bookId: 'b1' }), library({})), 'same');
    assert.equal(freshness(kept('remove book', { bookId: 'b1' }), library({ b1: entry() })), 'changed');
    assert.equal(freshness(kept('delete note', { noteId: 'note-a' }), library({ b1: entry() })), 'changed');
    assert.equal(freshness(kept('delete note', { noteId: 'note-z' }), library({ b1: entry() })), 'same');
    assert.equal(freshness(kept('delete quote', { quoteId: 'quote-a' }), library({ b1: entry() })), 'changed');
  });

  it('anything it cannot weigh is not sent without the reader', () => {
    for (const kind of ['placement', 'sticker', 'photo', 'own cover', 'cover', 'puzzle day', 'old notes', 'remove from journal']) {
      assert.equal(freshness(kept(kind, { bookId: 'b1' }), library({ b1: entry() })), 'unchecked', kind);
    }
  });
});
