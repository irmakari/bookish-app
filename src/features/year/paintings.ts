import { type Painting, paintings } from '@/data/paintings';

// The month's diamond painting, cut into one piece for every day of the
// month: each day with some reading paints the next one.

export type { Painting };

export type Piece = {
  // Index into the painting's palette; also the number printed on the canvas.
  colour: number;
  // Squares as `row * width + column`.
  cells: number[];
};

// The same painting every year: January's, February's, and so on.
export function paintingFor(month: number): Painting {
  return paintings[month % paintings.length];
}

// The squares of one colour, patch by patch, each patch read top to bottom,
// so that a day's piece is squares that sit together.
function squaresOf(painting: Painting, key: string): number[] {
  const width = painting.rows[0].length;
  const height = painting.rows.length;
  const at = (cell: number) => painting.rows[Math.floor(cell / width)][cell % width];
  const seen = new Set<number>();
  const ordered: number[] = [];

  for (let start = 0; start < width * height; start += 1) {
    if (seen.has(start) || at(start) !== key) continue;
    const patch: number[] = [];
    const open = [start];
    seen.add(start);
    while (open.length) {
      const cell = open.pop() as number;
      patch.push(cell);
      const column = cell % width;
      const neighbours = [
        cell - width,
        cell + width,
        column > 0 ? cell - 1 : -1,
        column < width - 1 ? cell + 1 : -1,
      ];
      for (const next of neighbours) {
        if (next < 0 || next >= width * height || seen.has(next) || at(next) !== key) continue;
        seen.add(next);
        open.push(next);
      }
    }
    ordered.push(...patch.sort((a, b) => a - b));
  }
  return ordered;
}

// How many of the month's days each colour takes: in proportion to its
// squares, never less than one, and adding up to the days exactly.
function daysPerColour(sizes: number[], days: number): number[] {
  const total = sizes.reduce((sum, size) => sum + size, 0);
  const fair = sizes.map((size) => (size * days) / total);
  const given = fair.map((share) => Math.max(1, Math.floor(share)));
  const sum = () => given.reduce((all, count) => all + count, 0);
  while (sum() < days) {
    const owed = fair.map((share, index) => share - given[index]);
    given[owed.indexOf(Math.max(...owed))] += 1;
  }
  while (sum() > days) {
    const over = fair.map((share, index) => (given[index] > 1 ? given[index] - share : -Infinity));
    given[over.indexOf(Math.max(...over))] -= 1;
  }
  return given;
}

const cache = new Map<string, Piece[]>();

// The painting cut into one piece per day of the month, in painting order.
// Each piece is a single colour and they are all about the same size.
export function piecesOf(painting: Painting, days: number): Piece[] {
  const cacheKey = `${painting.id}:${days}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const squares = painting.palette.map((entry) => squaresOf(painting, entry.key));
  const counts = daysPerColour(
    squares.map((cells) => cells.length),
    days,
  );
  const pieces: Piece[] = [];
  squares.forEach((cells, colour) => {
    const count = counts[colour];
    for (let index = 0; index < count; index += 1) {
      pieces.push({
        colour,
        cells: cells.slice(
          Math.floor((index * cells.length) / count),
          Math.floor(((index + 1) * cells.length) / count),
        ),
      });
    }
  });
  cache.set(cacheKey, pieces);
  return pieces;
}
