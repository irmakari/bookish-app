/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DecorKind } from '@/features/shelf/decor';
import { decorLimit, decorRefusal, MAX_CATS, MAX_DECOR } from '@/features/shelf/decorLimits';

describe('decorRefusal', () => {
  it('lets the first of anything onto an empty shelf', () => {
    for (const kind of Object.keys(decorLimit) as DecorKind[]) {
      assert.equal(decorRefusal([], kind), null, kind);
    }
  });

  it('holds each kind to its own number', () => {
    assert.equal(decorRefusal(['nazar'], 'nazar'), 'kind');
    assert.equal(decorRefusal(['coffee'], 'coffee'), null);
    assert.equal(decorRefusal(['coffee', 'coffee'], 'coffee'), 'kind');
    assert.equal(decorRefusal(['candle', 'candle'], 'candle'), null);
    assert.equal(decorRefusal(['candle', 'candle', 'candle'], 'candle'), 'kind');
  });

  it('keeps cats to two, whatever their coats', () => {
    assert.equal(MAX_CATS, 2);
    assert.equal(decorRefusal(['cat'], 'tabby'), null);
    assert.equal(decorRefusal(['cat', 'tabby'], 'ginger'), 'cats');
    // A third of the same coat is refused for its coat first.
    assert.equal(decorRefusal(['cat', 'tabby'], 'cat'), 'kind');
    assert.equal(decorRefusal(['cat', 'tabby'], 'plant'), null);
  });

  it('stops at ten decorations in all', () => {
    const shelf: DecorKind[] = ['plant', 'plant', 'candle', 'candle', 'candle', 'mug', 'mug', 'frame', 'frame', 'globe'];
    assert.equal(shelf.length, MAX_DECOR);
    assert.equal(decorRefusal(shelf, 'nazar'), 'total');
    assert.equal(decorRefusal(shelf.slice(1), 'nazar'), null);
  });

  it('leaves alone a shelf that already holds more than it may', () => {
    // Set out before there were limits: what is there stays, nothing more goes on.
    assert.equal(decorRefusal(['nazar', 'nazar', 'nazar'], 'nazar'), 'kind');
    assert.equal(decorRefusal(['cat', 'tabby', 'ginger'], 'tuxedo'), 'cats');
  });
});
