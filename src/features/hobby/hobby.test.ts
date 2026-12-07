/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { guessPuzzleKind, isHobby, isPuzzleKind, lastDays, puzzleProblems, puzzleTotals, solvedByDay } from '@/features/hobby/hobby';

describe('isHobby', () => {
  it('is a puzzle book only when the entry says so', () => {
    assert.equal(isHobby({ hobby: true }), true);
    assert.equal(isHobby({ hobby: false }), false);
    assert.equal(isHobby({}), false);
    assert.equal(isHobby(undefined), false);
    assert.equal(isHobby(null), false);
  });
});

describe('isPuzzleKind', () => {
  it('knows the kinds the database allows', () => {
    for (const kind of ['sudoku', 'crossword', 'wordsearch', 'logic', 'kakuro', 'other']) {
      assert.equal(isPuzzleKind(kind), true, kind);
    }
  });

  it('turns away anything else', () => {
    assert.equal(isPuzzleKind('chess'), false);
    assert.equal(isPuzzleKind(''), false);
    assert.equal(isPuzzleKind(null), false);
    assert.equal(isPuzzleKind(3), false);
  });
});

describe('guessPuzzleKind', () => {
  it('reads the kind from the title', () => {
    assert.equal(guessPuzzleKind('Sudoku: Orta Seviye 200 Bulmaca'), 'sudoku');
    assert.equal(guessPuzzleKind('Murdle: Volume 1'), 'logic');
    assert.equal(guessPuzzleKind('Murdoku'), 'logic');
    assert.equal(guessPuzzleKind('ÇENGEL BULMACA 3'), 'crossword');
    assert.equal(guessPuzzleKind('Kelime Avı Kitabı'), 'wordsearch');
    assert.equal(guessPuzzleKind('Kakuro Ustası'), 'kakuro');
    assert.equal(guessPuzzleKind('Zeka Oyunları ve Bulmacalar'), 'other');
  });

  it('leaves ordinary books alone', () => {
    assert.equal(guessPuzzleKind('Kürk Mantolu Madonna'), null);
    assert.equal(guessPuzzleKind('İnce Memed'), null);
    assert.equal(guessPuzzleKind('Dedektif Mantığı'), null);
    assert.equal(guessPuzzleKind(''), null);
  });
});

describe('puzzleProblems', () => {
  it('needs how many puzzles the book has', () => {
    assert.equal(puzzleProblems({ puzzles: '', solved: '' }).puzzles, 'missing');
    assert.equal(puzzleProblems({ puzzles: '0', solved: '' }).puzzles, 'range');
    assert.equal(puzzleProblems({ puzzles: '5001', solved: '' }).puzzles, 'range');
    assert.equal(puzzleProblems({ puzzles: '120', solved: '' }).puzzles, null);
  });

  it('takes no more solved than there are', () => {
    assert.equal(puzzleProblems({ puzzles: '120', solved: '47' }).solved, null);
    assert.equal(puzzleProblems({ puzzles: '120', solved: '120' }).solved, null);
    assert.equal(puzzleProblems({ puzzles: '120', solved: '121' }).solved, 'tooMany');
  });
});

describe('lastDays', () => {
  it('counts back to today, oldest first', () => {
    assert.deepEqual(lastDays('2026-12-08', 3), ['2026-12-06', '2026-12-07', '2026-12-08']);
  });

  it('crosses months and years', () => {
    assert.deepEqual(lastDays('2027-01-02', 4), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    assert.deepEqual(lastDays('2028-03-01', 2), ['2028-02-29', '2028-03-01']);
  });
});

describe('solvedByDay', () => {
  it('adds up the given books, day by day', () => {
    const days = { a: { '2026-12-07': 2, '2026-12-08': 1 }, b: { '2026-12-08': 3 }, c: { '2026-12-08': 9 } };
    assert.deepEqual(solvedByDay(days, ['a', 'b', 'gone']), { '2026-12-07': 2, '2026-12-08': 4 });
  });
});

describe('puzzleTotals', () => {
  // 2026-12-08 is a Tuesday.
  const today = '2026-12-08';

  it('counts the days in a row up to today', () => {
    const byDay = { '2026-12-05': 1, '2026-12-06': 2, '2026-12-07': 1, '2026-12-08': 3 };
    assert.equal(puzzleTotals(byDay, today).streak, 4);
  });

  it('keeps yesterday\'s streak until today is over', () => {
    assert.equal(puzzleTotals({ '2026-12-06': 1, '2026-12-07': 1 }, today).streak, 2);
  });

  it('breaks on a day missed', () => {
    assert.equal(puzzleTotals({ '2026-12-05': 1, '2026-12-08': 1 }, today).streak, 1);
    assert.equal(puzzleTotals({ '2026-12-06': 1 }, today).streak, 0);
    assert.equal(puzzleTotals({}, today).streak, 0);
  });

  it('counts the week from Monday and the month from the first', () => {
    const byDay = { '2026-11-30': 9, '2026-12-01': 4, '2026-12-06': 2, '2026-12-07': 3, '2026-12-08': 1 };
    const totals = puzzleTotals(byDay, today);
    assert.equal(totals.week, 4);
    assert.equal(totals.month, 10);
  });

  it('starts the week today on a Monday', () => {
    assert.equal(puzzleTotals({ '2026-12-06': 5, '2026-12-07': 2 }, '2026-12-07').week, 2);
  });
});
