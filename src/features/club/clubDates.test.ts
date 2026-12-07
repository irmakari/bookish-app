/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { daysLeftLabel, pageDueToday } from '@/features/club/clubDates';

describe('daysLeftLabel', () => {
  const today = '2026-12-07';

  it('says nothing without an end date', () => {
    assert.equal(daysLeftLabel(undefined, today), null);
  });

  it('counts the days, then tomorrow, today and over', () => {
    assert.equal(daysLeftLabel('2026-12-21', today), '14 gün kaldı');
    assert.equal(daysLeftLabel('2026-12-08', today), 'Yarın bitiyor');
    assert.equal(daysLeftLabel('2026-12-07', today), 'Bugün bitiyor');
    assert.equal(daysLeftLabel('2026-12-01', today), 'Süre doldu');
  });
});

describe('pageDueToday', () => {
  const book = { startsOn: '2026-12-01', endsOn: '2026-12-31' };

  it('has no target without an end date', () => {
    assert.equal(pageDueToday({ startsOn: '2026-12-01' }, 300, '2026-12-10'), null);
  });

  it('starts at the first page and ends at the last', () => {
    assert.equal(pageDueToday(book, 300, '2026-12-01'), 0);
    assert.equal(pageDueToday(book, 300, '2026-12-16'), 150);
    assert.equal(pageDueToday(book, 300, '2026-12-31'), 300);
  });

  it('stays at the last page once the time is up, and at nought before the start', () => {
    assert.equal(pageDueToday(book, 300, '2027-01-15'), 300);
    assert.equal(pageDueToday(book, 300, '2026-11-20'), 0);
  });

  it('wants the whole book when it starts and ends the same day', () => {
    assert.equal(pageDueToday({ startsOn: '2026-12-07', endsOn: '2026-12-07' }, 120, '2026-12-07'), 120);
  });
});
