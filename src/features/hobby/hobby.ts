// Puzzle books (sudoku, crossword, Murdle…) on the hobby shelf. Whether a
// book is one is the reader's own say, on their shelf entry. Puzzle books
// never count as reading: not in goals, stats, streaks, Wrapped or
// challenges. Plan: docs/hobi-rafi.md.

export type PuzzleKind = 'sudoku' | 'crossword' | 'wordsearch' | 'logic' | 'kakuro' | 'other';

export const puzzleKinds: PuzzleKind[] = ['sudoku', 'crossword', 'wordsearch', 'logic', 'kakuro', 'other'];

export function isPuzzleKind(value: unknown): value is PuzzleKind {
  return typeof value === 'string' && (puzzleKinds as string[]).includes(value);
}

// Whether a shelf entry (or a book seen through one) is a puzzle book.
export function isHobby(entry: { hobby?: boolean } | undefined | null): boolean {
  return !!entry?.hobby;
}

// Words in a title that say what kind of puzzle book it is, checked in
// order: "Çengel bulmaca" is a crossword before it is a puzzle book.
const kindWords: [PuzzleKind, string[]][] = [
  ['sudoku', ['sudoku']],
  ['kakuro', ['kakuro']],
  // Not "dedektif" or "logic" alone: detective novels and Logicomix are books.
  ['logic', ['murdle', 'murdoku', 'mantık bulmaca', 'mantik bulmaca', 'logic puzzle']],
  ['wordsearch', ['kelime avı', 'kelime avi', 'word search', 'wordsearch']],
  ['crossword', ['çengel', 'cengel', 'crossword', 'kare bulmaca']],
  ['other', ['bulmaca', 'puzzle', 'brain teaser', 'zeka oyun']],
];

// The kind of puzzle book a title suggests, or null when it reads like any
// other book. Used to switch the puzzle form on when adding one.
export function guessPuzzleKind(title: string): PuzzleKind | null {
  const text = title.toLocaleLowerCase('tr-TR');
  for (const [kind, words] of kindWords) {
    if (words.some((word) => text.includes(word))) return kind;
  }
  return null;
}

export type PuzzleDetails = { kind: PuzzleKind; puzzles: number; solved: number };

export const MAX_PUZZLES = 5000;

// What is wrong with the puzzle form, if anything, as typed.
export function puzzleProblems(form: { puzzles: string; solved: string }) {
  const puzzles = Number(form.puzzles);
  const solved = Number(form.solved || 0);
  return {
    puzzles: !form.puzzles.trim()
      ? ('missing' as const)
      : !Number.isInteger(puzzles) || puzzles < 1 || puzzles > MAX_PUZZLES
        ? ('range' as const)
        : null,
    solved: !Number.isInteger(solved) || solved < 0 ? ('range' as const) : puzzles >= 1 && solved > puzzles ? ('tooMany' as const) : null,
  };
}

// The `count` days up to and including `today` (YYYY-MM-DD), oldest first:
// the row of dots under the +1.
export function lastDays(today: string, count: number): string[] {
  const [year, month, day] = today.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  return Array.from({ length: count }, (_, index) => {
    // Noon, so a clock change never moves it to another day.
    const date = new Date(year, month - 1, day - (count - 1 - index), 12);
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  });
}

// Puzzles solved each day across the given books, from their days by book.
export function solvedByDay(days: Record<string, Record<string, number>>, bookIds: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const id of bookIds) {
    for (const [day, solved] of Object.entries(days[id] ?? {})) {
      if (solved > 0) out[day] = (out[day] ?? 0) + solved;
    }
  }
  return out;
}

// The hobby shelf's own numbers, apart from reading's: days in a row with a
// puzzle solved, and puzzles solved this week (from Monday) and this month.
// A streak not yet kept up today still counts until the day is over.
export function puzzleTotals(byDay: Record<string, number>, today: string): { streak: number; week: number; month: number } {
  const solved = (day: string) => byDay[day] ?? 0;
  const [year, month, date] = today.split('-').map(Number);
  const monday = (new Date(year, month - 1, date, 12).getDay() + 6) % 7;
  const week = lastDays(today, monday + 1).reduce((sum, day) => sum + solved(day), 0);
  const thisMonth = Object.entries(byDay)
    .filter(([day]) => day.slice(0, 7) === today.slice(0, 7) && day <= today)
    .reduce((sum, [, count]) => sum + count, 0);
  // Back from today (or yesterday, if nothing yet today) while each day has some.
  const back = lastDays(today, 400).reverse();
  let streak = 0;
  for (const [index, day] of back.entries()) {
    if (solved(day) > 0) streak += 1;
    else if (index > 0) break;
  }
  return { streak, week, month: thisMonth };
}
