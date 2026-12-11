/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  BOARD_INNER,
  boardInner,
  BOARDS,
  booksOnBoards,
  fitIn,
  type Footing,
  type Measure,
  pastBoards,
  swapIn,
  trimToBoards,
  withoutBook,
} from '@/features/shelf/boards';
import type { ShelfEntry } from '@/features/shelf/layout';

// Boards 100 wide, with no gaps. A book is as wide as `book()` made it (25
// by default), a decoration 30, a stack 40. Books named "?…" are not loaded
// yet and take no room.
const INNER = 100;
const widths = new Map<string, number>();
const book = (id: string, width = 25) => {
  widths.set(id, width);
  return id;
};
const row = (n: number, prefix: string) => Array.from({ length: n }, (_, i) => book(`${prefix}${i}`));

const measure: Measure = (entries) => {
  const out: Footing[] = [];
  let shelf = 0;
  let broken = false;
  entries.forEach((entry, index) => {
    if (typeof entry === 'object' && 'break' in entry) {
      broken = out.length > 0;
      return;
    }
    let footing: Omit<Footing, 'shelf'> | null = null;
    if (typeof entry === 'string') {
      if (!entry.startsWith('?')) footing = { index, width: widths.get(entry) ?? 25, gap: 0, pair: 0, books: [entry] };
    } else if ('decor' in entry) footing = { index, width: 30, gap: 0, pair: 0, books: [] };
    else if ('stack' in entry) footing = { index, width: 40, gap: 0, pair: 0, books: entry.stack };
    if (!footing) return;
    if (broken) shelf += 1;
    broken = false;
    out.push({ ...footing, shelf });
  });
  return out;
};

describe('the boards', () => {
  it('are three, as wide as on a 375 point phone', () => {
    assert.equal(BOARDS, 3);
    assert.equal(BOARD_INNER, 287);
    assert.equal(boardInner(400), 287);
    assert.equal(boardInner(250), 250);
  });
});

describe('pastBoards', () => {
  it('is empty while everything fits on three boards', () => {
    assert.deepEqual(pastBoards(measure(row(12, 'a')), INNER), []);
  });

  it('is the end of the arrangement once the three boards are full', () => {
    assert.deepEqual(
      pastBoards(measure(row(14, 'a')), INNER).map((each) => each.books[0]),
      ['a12', 'a13'],
    );
  });

  it('counts the boards the reader started with breaks', () => {
    const entries: ShelfEntry[] = [
      book('x1', 20),
      { break: true },
      book('x2', 20),
      { break: true },
      book('x3', 20),
      { break: true },
      book('x4', 20),
    ];
    assert.deepEqual(
      pastBoards(measure(entries), INNER).map((each) => each.books[0]),
      ['x4'],
    );
  });
});

describe('booksOnBoards', () => {
  it('has the books on the three boards, stacks too, and not those past them', () => {
    const over: ShelfEntry[] = [...row(11, 'c'), { stack: ['s1', 's2'] }];
    const shown = booksOnBoards(measure(over), INNER);
    assert.equal(shown.has('c10'), true);
    assert.equal(shown.has('s1'), false);
    const fits: ShelfEntry[] = [...row(9, 'd'), { stack: ['s1', 's2'] }];
    assert.equal(booksOnBoards(measure(fits), INNER).has('s2'), true);
  });
});

describe('trimToBoards', () => {
  it('leaves an arrangement that fits as it is', () => {
    const entries = row(12, 'e');
    const trimmed = trimToBoards(entries, measure, INNER);
    assert.equal(trimmed.entries, entries);
    assert.deepEqual(trimmed.boxed, []);
  });

  it('puts the books past the last board in the box, in order', () => {
    const entries = row(15, 'f');
    const trimmed = trimToBoards(entries, measure, INNER);
    assert.deepEqual(trimmed.entries, entries.slice(0, 12));
    assert.deepEqual(trimmed.boxed, ['f12', 'f13', 'f14']);
    assert.equal(trimmed.dropped, 0);
  });

  it('puts a decoration pushed off back where there is room, or takes it off', () => {
    // A first board with room, full second and third boards, a cat past them.
    const roomy: ShelfEntry[] = [book('first', 20), { break: true }, ...row(8, 'g'), { decor: 'cat' }];
    const kept = trimToBoards(roomy, measure, INNER);
    assert.deepEqual(kept.entries.slice(0, 3), ['first', { decor: 'cat' }, { break: true }]);
    assert.equal(kept.dropped, 0);
    const full: ShelfEntry[] = [...row(12, 'h'), { decor: 'cat' }];
    const gone = trimToBoards(full, measure, INNER);
    assert.equal(gone.dropped, 1);
    assert.deepEqual(gone.entries, full.slice(0, 12));
  });

  it('never boxes a book that is not loaded yet', () => {
    const entries: ShelfEntry[] = [...row(12, 'i'), '?late'];
    const trimmed = trimToBoards(entries, measure, INNER);
    assert.deepEqual(trimmed.boxed, []);
    assert.equal(trimmed.entries.includes('?late'), true);
  });
});

describe('fitIn', () => {
  it('starts an empty shelf', () => {
    assert.deepEqual(fitIn([], book('j0'), measure, INNER), ['j0']);
  });

  it('goes at the end of the lowest board with room, moving nothing', () => {
    // The first board has room for 50, the second for 25.
    const entries: ShelfEntry[] = [book('wide', 50), { break: true }, ...row(3, 'k')];
    assert.deepEqual(fitIn(entries, book('new'), measure, INNER), [...entries, 'new']);
    assert.deepEqual(fitIn(entries, book('fat', 40), measure, INNER), ['wide', 'fat', { break: true }, 'k0', 'k1', 'k2']);
  });

  it('opens the next board while there is one', () => {
    const entries = row(4, 'l');
    assert.deepEqual(fitIn(entries, book('m'), measure, INNER), [...entries, { break: true }, 'm']);
  });

  it('refuses once the three boards are full', () => {
    assert.equal(fitIn(row(12, 'n'), book('o', 10), measure, INNER), null);
    assert.equal(fitIn(row(12, 'n'), { decor: 'cat' }, measure, INNER), null);
  });
});

describe('withoutBook', () => {
  it('takes a book off, out of a stack too, and an emptied stack with it', () => {
    const entries: ShelfEntry[] = ['p1', { stack: ['p2'] }, { stack: ['p3', 'p4'] }, { break: true }];
    assert.deepEqual(withoutBook(entries, 'p1'), [{ stack: ['p2'] }, { stack: ['p3', 'p4'] }]);
    assert.deepEqual(withoutBook(entries, 'p2'), ['p1', { stack: ['p3', 'p4'] }]);
    assert.deepEqual(withoutBook(entries, 'p4'), ['p1', { stack: ['p2'] }, { stack: ['p3'] }]);
  });
});

describe('swapIn', () => {
  it('puts the book from the box where the other stood, and the other in the box', () => {
    const swapped = swapIn(row(12, 'r'), 'r5', book('in'), measure, INNER);
    assert.equal(swapped.entries[5], 'in');
    assert.equal(swapped.entries.includes('r5'), false);
    assert.deepEqual(swapped.boxed, ['r5']);
  });

  it('boxes what a thicker book pushes past the last board', () => {
    const swapped = swapIn(row(12, 's'), 's9', book('thick', 40), measure, INNER);
    assert.equal(swapped.entries.includes('thick'), true);
    assert.deepEqual(swapped.boxed, ['s9', 's11']);
  });

  it('starts the board with the new book when it would not fit in the old one’s place', () => {
    const entries: ShelfEntry[] = [...row(8, 't'), ...['u0', 'u1', 'u2', 'u3', 'u4'].map((id) => book(id, 20))];
    const swapped = swapIn(entries, 'u4', book('huge', 60), measure, INNER);
    assert.equal(booksOnBoards(measure(swapped.entries), INNER).has('huge'), true);
    assert.deepEqual(swapped.boxed, ['u4', 'u2', 'u3']);
  });
});
