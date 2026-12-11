/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isSuspendedError, suspendedOr } from '@/features/safety/suspension';
import { tr } from '@/i18n/tr';

describe('suspendedOr', () => {
  it('explains a suspended account’s refusal', () => {
    assert.ok(isSuspendedError({ message: 'Account suspended' }));
    assert.equal(suspendedOr({ message: 'Account suspended' }, 'x'), tr.safety.suspended);
  });

  it('tells a suspension apart from other refusals with the same code', () => {
    // Post-its: 42501 also means "friends only"; the suspension wins.
    assert.ok(isSuspendedError({ message: 'Account suspended', code: '42501' } as { message: string }));
    assert.ok(!isSuspendedError({ message: 'new row violates row-level security policy', code: '42501' } as { message: string }));
  });

  it('keeps the usual message for anything else', () => {
    assert.ok(!isSuspendedError({ message: 'Failed to fetch' }));
    assert.equal(suspendedOr({ message: 'Failed to fetch' }, 'x'), 'x');
    assert.equal(suspendedOr(null, 'x'), 'x');
  });
});
