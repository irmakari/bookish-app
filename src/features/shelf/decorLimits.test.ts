/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { decorCategory, type DecorKind, decorKinds, isDecorKind } from '@/features/shelf/decorKinds';
import { categoryLimit, decorLimit, decorRefusal, MAX_DECOR } from '@/features/shelf/decorLimits';

describe('decorRefusal', () => {
  it('lets the first of anything onto an empty shelf', () => {
    for (const kind of Object.keys(decorLimit) as DecorKind[]) {
      assert.equal(decorRefusal([], kind), null, kind);
    }
  });

  it('gives every kind a family', () => {
    for (const kind of Object.keys(decorLimit) as DecorKind[]) {
      assert.ok(categoryLimit[decorCategory[kind]] >= 1, kind);
    }
  });

  it('holds each kind to its own number', () => {
    assert.equal(decorRefusal(['nazar'], 'nazar'), 'kind');
    assert.equal(decorRefusal(['coffee'], 'coffee'), null);
    assert.equal(decorRefusal(['coffee', 'coffee'], 'coffee'), 'kind');
    assert.equal(decorRefusal(['candle'], 'candle'), null);
    assert.equal(decorRefusal(['candle', 'candle'], 'candle'), 'kind');
  });

  it('keeps cats to two, whatever their coats', () => {
    assert.equal(categoryLimit.cats, 2);
    assert.equal(decorRefusal(['cat'], 'tabby'), null);
    assert.equal(decorRefusal(['cat', 'tabby'], 'ginger'), 'category');
    // A third of the same coat is refused for its coat first.
    assert.equal(decorRefusal(['cat', 'tabby'], 'cat'), 'kind');
    assert.equal(decorRefusal(['cat', 'tabby'], 'plant'), null);
  });

  it('holds a family to its number across its kinds', () => {
    assert.equal(decorRefusal(['plant', 'plant', 'ivy'], 'ivy'), 'category');
    assert.equal(decorRefusal(['plant', 'ivy'], 'ivy'), null);
    assert.equal(decorRefusal(['coffee', 'coffee', 'mug'], 'mug'), 'category');
    assert.equal(decorRefusal(['globe', 'hourglass', 'glasses'], 'inkwell'), 'category');
    assert.equal(decorRefusal(['frame', 'frame'], 'nazar'), 'category');
  });

  it('stops at six decorations in all', () => {
    const shelf: DecorKind[] = ['plant', 'candle', 'mug', 'frame', 'globe', 'cat'];
    assert.equal(shelf.length, MAX_DECOR);
    assert.equal(decorRefusal(shelf, 'snowglobe'), 'total');
    assert.equal(decorRefusal(shelf.slice(1), 'snowglobe'), null);
  });

  it('leaves alone a shelf that already holds more than it may', () => {
    // Set out before there were limits: what is there stays, nothing more goes on.
    assert.equal(decorRefusal(['nazar', 'nazar', 'nazar'], 'nazar'), 'kind');
    assert.equal(decorRefusal(['cat', 'tabby', 'ginger'], 'tuxedo'), 'category');
    const ten: DecorKind[] = ['plant', 'plant', 'candle', 'candle', 'candle', 'mug', 'mug', 'frame', 'frame', 'globe'];
    assert.equal(decorRefusal(ten, 'snowglobe'), 'total');
  });
});

describe('isDecorKind', () => {
  // A later version may save a kind this one cannot draw: the shelf skips it.
  it('knows its own kinds only', () => {
    for (const kind of decorKinds) assert.equal(isDecorKind(kind), true, kind);
    assert.equal(isDecorKind('dragon'), false);
    assert.equal(isDecorKind('toString'), false);
    assert.equal(isDecorKind(undefined), false);
  });
});
