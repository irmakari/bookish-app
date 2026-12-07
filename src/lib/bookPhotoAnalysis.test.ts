/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mainColour, type Pixels } from '@/lib/bookPhotoAnalysis';

type Paint = (x: number, y: number) => [number, number, number];

const SIZE = 100;
const whole = { x: 0, y: 0, width: SIZE, height: SIZE };

function photo(paint: Paint): Pixels {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b] = paint(x, y);
      data.set([r, g, b, 255], (y * SIZE + x) * 4);
    }
  }
  return { width: SIZE, height: SIZE, data };
}

function rgb(colour: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)) as [number, number, number];
}

// A blue that light falls on unevenly: dim at the top, bright at the bottom.
const litBlue: Paint = (_x, y) => {
  const v = 0.35 + (0.6 * y) / SIZE;
  return [Math.round(40 * v), Math.round(90 * v), Math.round(230 * v)];
};
// A shadow: near black, a little noisy.
const shadow: Paint = (x, y) => {
  const n = 12 + ((x * 7 + y * 13) % 9);
  return [n, n, n + 2];
};

describe('mainColour', () => {
  it('gives a flat cover its own colour', () => {
    assert.equal(mainColour(photo(() => [180, 30, 40]), whole), '#B41E28');
  });

  it('keeps an unevenly lit cover its colour over a shadow across it', () => {
    // The left 40 % in shadow: a single near-black, where the blue is
    // spread over many shades by the light.
    const pixels = photo((x, y) => (x < 40 ? shadow(x, y) : litBlue(x, y)));
    const [r, g, b] = rgb(mainColour(pixels, whole));
    assert.ok(b > 120 && b > r * 3 && b > g * 1.5, `expected blue, got ${r},${g},${b}`);
  });

  it('keeps a black cover black, small coloured type and all', () => {
    const pixels = photo((x, y) => (y > 40 && y < 55 && x > 20 && x < 80 ? [200, 40, 40] : shadow(x, y)));
    const [r, g, b] = rgb(mainColour(pixels, whole));
    assert.ok(r < 40 && g < 40 && b < 40, `expected black, got ${r},${g},${b}`);
  });

  it('keeps a cream cover light', () => {
    const [r, g, b] = rgb(mainColour(photo(() => [240, 232, 214]), whole));
    assert.ok(r > 220 && g > 210 && b > 190, `expected cream, got ${r},${g},${b}`);
  });

  it('counts a red either side of 0 degrees as one red', () => {
    // Half a red leaning to purple, half leaning to orange, against a larger
    // grey; together the red is more.
    const pixels = photo((x, y) => (y < 30 ? [200, 30, 45] : y < 60 ? [200, 45, 30] : [128, 128, 128]));
    const [r, g, b] = rgb(mainColour(pixels, whole));
    assert.ok(r > 150 && g < 60 && b < 60, `expected red, got ${r},${g},${b}`);
  });
});
