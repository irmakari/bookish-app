import { allSessions, TODAY } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';

import { usePaintings } from './paintingChoice';
import type { Painting } from './paintings';

export type FinishedPainting = { painting: Painting; year: number; month: number };

// The paintings the reader has finished: one for every month read on every
// one of its days, oldest first. A painting finished twice is listed once.
export function useFinishedPaintings(): FinishedPainting[] {
  useLibrary();
  const paintingOf = usePaintings();

  const read = new Set(allSessions().map((session) => session.date));
  const first = [...read].sort()[0];
  if (!first) return [];

  const finished: FinishedPainting[] = [];
  const last = { year: Number(TODAY.slice(0, 4)), month: Number(TODAY.slice(5, 7)) - 1 };
  let year = Number(first.slice(0, 4));
  let month = Number(first.slice(5, 7)) - 1;
  while (year < last.year || (year === last.year && month <= last.month)) {
    const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
    let painted = 0;
    for (let day = 1; day <= days; day += 1) {
      if (read.has(prefix + String(day).padStart(2, '0'))) painted += 1;
    }
    const painting = paintingOf(year, month);
    if (painted === days && !finished.some((entry) => entry.painting.id === painting.id)) {
      finished.push({ painting, year, month });
    }
    month += 1;
    if (month === 12) {
      month = 0;
      year += 1;
    }
  }
  return finished;
}
