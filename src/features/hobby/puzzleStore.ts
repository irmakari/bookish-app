import { useEffect, useSyncExternalStore } from 'react';

import { entryOf, queueWrite, setHobby } from '@/features/library/libraryStore';
import { todayIso } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

import { lastDays } from './hobby';

// How many puzzles the reader solved in each puzzle book, day by day:
// the +1s on the hobby shelf. Kept apart from reading sessions, so solving
// never counts as reading (docs/hobi-rafi.md). The book's own count of
// solved puzzles is its `page` in the library; this is only the days.

// Puzzles solved, by book id and then by day (YYYY-MM-DD).
export type PuzzleDays = Record<string, Record<string, number>>;

// A day's count can be no more than the database allows.
const MAX_A_DAY = 500;
// Enough days back for a long streak and a year of counts.
const DAYS_KEPT = 400;

let owner: string | null = null;
let days: PuzzleDays = {};
// Days changed on the phone since the account's copy was asked for: kept
// over what it sends back, which may be from before them.
let changed = new Set<string>();
const listeners = new Set<() => void>();
const cacheKey = (id: string) => `bookish.puzzleDays.${id}`;

function commit(next: PuzzleDays) {
  days = next;
  if (owner) {
    try {
      localStorage.setItem(cacheKey(owner), JSON.stringify(next));
    } catch {
      // Still kept for this session.
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function usePuzzleDays(): PuzzleDays {
  return useSyncExternalStore(subscribe, () => days);
}

async function fetchDays(userId: string): Promise<PuzzleDays | null> {
  const since = lastDays(todayIso(), DAYS_KEPT)[0];
  const { data, error } = await supabase
    .from('puzzle_days')
    .select('book_id, day, solved')
    .eq('user_id', userId)
    .gte('day', since);
  if (error) {
    // Before the hobby shelf's migration the table is not there yet.
    console.warn('Puzzle days not loaded', error.message);
    return null;
  }
  const out: PuzzleDays = {};
  for (const row of data ?? []) {
    const book = row.book_id as string;
    out[book] = { ...out[book], [row.day as string]: row.solved as number };
  }
  return out;
}

// Swaps in the signed-in reader's days: the phone's copy at once, then the
// account's.
export function usePuzzleDaysSync(userId: string | null) {
  useEffect(() => {
    owner = userId;
    changed = new Set();
    if (!userId) {
      commit({});
      return;
    }
    try {
      const cached = localStorage.getItem(cacheKey(userId));
      commit(cached ? (JSON.parse(cached) as PuzzleDays) : {});
    } catch {
      commit({});
    }
    let current = true;
    fetchDays(userId).then((fresh) => {
      if (!current || !fresh || owner !== userId) return;
      const merged: PuzzleDays = { ...fresh };
      for (const key of changed) {
        const [book, day] = key.split('|');
        merged[book] = { ...merged[book], [day]: days[book]?.[day] ?? 0 };
      }
      commit(merged);
    });
    return () => {
      current = false;
    };
  }, [userId]);
}

// Solved puzzles in a book on a day.
export function solvedOn(all: PuzzleDays, bookId: string, day: string): number {
  return all[bookId]?.[day] ?? 0;
}

// Counts `by` puzzles solved in a puzzle book today, or takes them back when
// negative. The book's count moves by as much, never past its last puzzle
// or below none; all solved finishes it. Taking back lowers today's count
// too, but not below none: a mistake from another day is only put right in
// the book's count.
export function solve(id: string, by: number) {
  const entry = entryOf(id);
  if (!entry?.hobby || !entry.puzzles || !by) return;
  const before = entry.page ?? 0;
  const after = Math.max(0, Math.min(entry.puzzles, before + by));
  const step = after - before;
  if (!step) return;
  const day = todayIso();
  const count = Math.max(0, Math.min(MAX_A_DAY, solvedOn(days, id, day) + step));
  changed.add(`${id}|${day}`);
  commit({ ...days, [id]: { ...days[id], [day]: count } });
  setHobby(id, { kind: entry.puzzleKind ?? 'other', puzzles: entry.puzzles, solved: after });
  // After the book's own row, which the day's row hangs off.
  queueWrite('puzzle day', (userId) =>
    supabase.from('puzzle_days').upsert({ user_id: userId, book_id: id, day, solved: count }),
  );
}
