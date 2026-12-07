/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { daysLeftInYear, noHurry } from '@/lib/goalPace';

describe('daysLeftInYear', () => {
  it('counts the days after today', () => {
    assert.equal(daysLeftInYear('2026-12-07'), 24);
    assert.equal(daysLeftInYear('2026-12-31'), 0);
    assert.equal(daysLeftInYear('2026-01-01'), 364);
  });
});

describe('noHurry', () => {
  it('says no hurry when a week a book is enough', () => {
    assert.equal(noHurry(26, 364), true);
    assert.equal(noHurry(3, 24), true);
  });

  it('does not say it when the days cannot hold the books', () => {
    assert.equal(noHurry(23, 24), false);
    assert.equal(noHurry(1, 0), false);
  });

  it('has nothing to hurry once the goal is met', () => {
    assert.equal(noHurry(0, 0), true);
  });
});
