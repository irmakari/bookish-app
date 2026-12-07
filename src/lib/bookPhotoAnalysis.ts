// Pure pixel work for book photos: where the book is, and what colour it is.
// No React Native here, so it runs the same on every platform.

export type Pixels = { width: number; height: number; data: Uint8Array }; // RGBA
export type Box = { x: number; y: number; width: number; height: number };

// A cover is taller than it is wide; anything outside this is not a book.
const MIN_RATIO = 0.45;
const MAX_RATIO = 0.95;
// What a cover is cut to when the book cannot be told from its background.
export const BOOK_RATIO = 2 / 3;

function at(pixels: Pixels, x: number, y: number): [number, number, number] {
  const i = (y * pixels.width + x) * 4;
  return [pixels.data[i], pixels.data[i + 1], pixels.data[i + 2]];
}

function distance(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

// The longest stretch of true values, forgiving gaps of `gap` falses inside it.
function longestRun(flags: boolean[], gap: number): [number, number] | null {
  let best: [number, number] | null = null;
  let start = -1;
  let last = -1;
  for (let i = 0; i <= flags.length; i++) {
    const on = i < flags.length && flags[i];
    if (on) {
      if (start < 0 || i - last - 1 > gap) {
        if (start >= 0 && (!best || last - start > best[1] - best[0])) best = [start, last];
        start = i;
      }
      last = i;
    }
  }
  if (start >= 0 && (!best || last - start > best[1] - best[0])) best = [start, last];
  return best;
}

// Finds the book in a photo of a book lying on a table, held in a hand or
// standing against a wall: the part that differs from the photo's edges.
// Returns null when the edges are not one background (the cover already
// fills the frame, or the scene is too busy to tell).
export function findBook(pixels: Pixels): Box | null {
  const { width, height } = pixels;
  const band = Math.max(1, Math.round(Math.min(width, height) * 0.04));

  const border: [number, number, number][] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x < band || y < band || x >= width - band || y >= height - band) border.push(at(pixels, x, y));
    }
  }
  const background: [number, number, number] = [
    median(border.map((c) => c[0])),
    median(border.map((c) => c[1])),
    median(border.map((c) => c[2])),
  ];
  const spread = border.map((c) => distance(c, background));
  const threshold = Math.max(40, median(spread) * 3);
  const uniform = spread.filter((d) => d < threshold).length / spread.length;
  if (uniform < 0.6) return null;

  // The book's shadow is the background, only darker: every channel dimmed
  // by about the same amount. It is not part of the book.
  const shadow = (c: [number, number, number]) => {
    const ratios = [0, 1, 2].map((i) => (c[i] + 8) / (background[i] + 8));
    const mean = (ratios[0] + ratios[1] + ratios[2]) / 3;
    return mean > 0.35 && mean < 0.92 && ratios.every((r) => Math.abs(r - mean) < 0.08);
  };

  const book = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const c = at(pixels, x, y);
      if (distance(c, background) > threshold && !shadow(c)) book[y * width + x] = 1;
    }
  }

  const columnsIn = (top: number, bottom: number) => {
    const flags: boolean[] = [];
    for (let x = 0; x < width; x++) {
      let count = 0;
      for (let y = top; y <= bottom; y++) count += book[y * width + x];
      flags.push(count / (bottom - top + 1) > 0.3);
    }
    return longestRun(flags, 2);
  };
  const rowsIn = (left: number, right: number) => {
    const flags: boolean[] = [];
    for (let y = 0; y < height; y++) {
      let count = 0;
      for (let x = left; x <= right; x++) count += book[y * width + x];
      flags.push(count / (right - left + 1) > 0.5);
    }
    return longestRun(flags, 2);
  };

  // Columns over the whole height first, then rows within them, then the
  // columns again within those rows, which tightens both sides.
  const roughColumns = columnsIn(0, height - 1);
  if (!roughColumns) return null;
  const rows = rowsIn(roughColumns[0], roughColumns[1]);
  if (!rows) return null;
  const columns = columnsIn(rows[0], rows[1]) ?? roughColumns;

  const box = { x: columns[0], y: rows[0], width: columns[1] - columns[0] + 1, height: rows[1] - rows[0] + 1 };
  const ratio = box.width / box.height;
  const share = (box.width * box.height) / (width * height);
  if (share < 0.15 || ratio < MIN_RATIO || ratio > MAX_RATIO) return null;
  return box;
}

// The largest box of book proportions in the middle of the frame, or the
// whole frame when it is already shaped like a cover.
export function centreCrop(width: number, height: number): Box {
  const ratio = width / height;
  if (ratio >= 0.55 && ratio <= 0.8) return { x: 0, y: 0, width, height };
  if (ratio > BOOK_RATIO) {
    const w = Math.round(height * BOOK_RATIO);
    return { x: Math.round((width - w) / 2), y: 0, width: w, height };
  }
  const h = Math.round(width / BOOK_RATIO);
  return { x: 0, y: Math.round((height - h) / 2), width, height: h };
}

function hex(value: number): string {
  return Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, '0');
}

type Tally = { count: number; r: number; g: number; b: number };

const tally = (): Tally => ({ count: 0, r: 0, g: 0, b: 0 });

function add(into: Tally, r: number, g: number, b: number) {
  into.count += 1;
  into.r += r;
  into.g += g;
  into.b += b;
}

// Hue in steps of 15 degrees; a cover's colour is judged three steps at a
// time, so a red either side of 0 degrees still counts as one red.
const HUE_BINS = 24;
// Below this a pixel is a grey, and below DARK it is too dark to tell its
// colour at all (shadow, black print).
const SATURATED = 0.25;
const DARK = 0.2;
const LIGHT = 0.8;
// A colour wins over a grey a little short of a majority: a shadow or a
// dark picture on the cover is grey too, and should not decide the spine.
const COLOUR_WEIGHT = 1.35;

// The cover's main colour, for the spine on the shelf. Pixels are sorted by
// hue, not by exact colour: light falls unevenly on a photographed cover,
// which spreads one paint over many shades, while its shadows all fall
// into one near-black. Counting shades made the shadows win; counting hues
// keeps the paint together, whatever the light. A cover that is mostly
// black, white or grey still gets that.
export function mainColour(pixels: Pixels, box: Box): string {
  // Stay off the edges, where a sliver of the table may still show.
  const insetX = Math.round(box.width * 0.08);
  const insetY = Math.round(box.height * 0.08);
  const hues = Array.from({ length: HUE_BINS }, tally);
  const greys = { dark: tally(), mid: tally(), light: tally() };
  for (let y = box.y + insetY; y < box.y + box.height - insetY; y++) {
    for (let x = box.x + insetX; x < box.x + box.width - insetX; x++) {
      const [r, g, b] = at(pixels, x, y);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const value = max / 255;
      const saturation = max ? (max - min) / max : 0;
      if (saturation >= SATURATED && value >= DARK) {
        add(hues[Math.floor(hue(r, g, b, max, min) / (360 / HUE_BINS)) % HUE_BINS], r, g, b);
      } else {
        add(value < DARK ? greys.dark : value > LIGHT ? greys.light : greys.mid, r, g, b);
      }
    }
  }

  let colour: Tally | undefined;
  for (let i = 0; i < HUE_BINS; i++) {
    const window = tally();
    for (const j of [i - 1, i, i + 1]) {
      const bin = hues[(j + HUE_BINS) % HUE_BINS];
      window.count += bin.count;
      window.r += bin.r;
      window.g += bin.g;
      window.b += bin.b;
    }
    if (!colour || window.count > colour.count) colour = window;
  }
  let grey: Tally | undefined;
  for (const band of [greys.dark, greys.mid, greys.light]) if (!grey || band.count > grey.count) grey = band;

  const best = colour && grey && colour.count * COLOUR_WEIGHT >= grey.count ? colour : grey;
  if (!best?.count) return '#7D5A3C';
  return `#${hex(best.r / best.count)}${hex(best.g / best.count)}${hex(best.b / best.count)}`.toUpperCase();
}

function hue(r: number, g: number, b: number, max: number, min: number): number {
  const d = max - min;
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
