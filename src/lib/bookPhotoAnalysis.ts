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

// The cover's main colour: the one most of it is painted in, which is the
// colour the real spine usually carries too. Small type and pictures lose
// to the background they sit on.
export function mainColour(pixels: Pixels, box: Box): string {
  // Stay off the edges, where a sliver of the table may still show.
  const insetX = Math.round(box.width * 0.08);
  const insetY = Math.round(box.height * 0.08);
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  for (let y = box.y + insetY; y < box.y + box.height - insetY; y++) {
    for (let x = box.x + insetX; x < box.x + box.width - insetX; x++) {
      const [r, g, b] = at(pixels, x, y);
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      const bucket = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
      bucket.count += 1;
      bucket.r += r;
      bucket.g += g;
      bucket.b += b;
      buckets.set(key, bucket);
    }
  }
  let best: { count: number; r: number; g: number; b: number } | undefined;
  for (const bucket of buckets.values()) if (!best || bucket.count > best.count) best = bucket;
  if (!best) return '#7D5A3C';
  return `#${hex(best.r / best.count)}${hex(best.g / best.count)}${hex(best.b / best.count)}`.toUpperCase();
}
