import type { ReadingMood } from '@/data/readingMoods';
import type { Entry, LoggedSession } from '@/features/library/libraryStore';

// What the reader did with one book, day by day, for the timeline on its
// page. Made only from what is already kept: the days on the entry (shelved,
// started, finished), the reading sessions logged for the book (a timed
// session, or the bookmark moved on, which logs one with no minutes), and
// the days notes and quotes were written.
//
// Where the bookmark stood at the end of a day is not kept. It is counted
// back from where it is now by taking off the pages logged after that day,
// the same way readingLog's `progressOn` does.

export type ActivityItem =
  | { kind: 'finished' }
  // `moods`: how the day's sittings felt, each once, in the order picked.
  | { kind: 'read'; pages: number; minutes: number; reached: number | null; moods: ReadingMood[] }
  | { kind: 'notes'; count: number }
  | { kind: 'quotes'; count: number }
  | { kind: 'started' }
  | { kind: 'added' };

export type ActivityDay = { date: string; items: ActivityItem[] };

// Within a day the latest kind of step comes first, as the days do.
const ORDER: ActivityItem['kind'][] = ['finished', 'read', 'quotes', 'notes', 'started', 'added'];

// Dates from the account may carry a time; only the day matters here.
const day = (date: string) => date.slice(0, 10);

export function bookActivity(bookId: string, entry: Entry, sessions: LoggedSession[], pages: number): ActivityDay[] {
  const days = new Map<string, ActivityItem[]>();
  const add = (date: string | undefined, item: ActivityItem) => {
    if (!date) return;
    const list = days.get(day(date));
    if (list) list.push(item);
    else days.set(day(date), [item]);
  };

  add(entry.addedAt, { kind: 'added' });
  if (entry.status !== 'tbr') add(entry.startedAt, { kind: 'started' });
  if (entry.status === 'read') add(entry.finishedAt, { kind: 'finished' });

  // Notes and quotes are counted per day, not listed: the journal has them.
  const count = (list: { createdAt: string }[]) => {
    const per = new Map<string, number>();
    for (const item of list) per.set(day(item.createdAt), (per.get(day(item.createdAt)) ?? 0) + 1);
    return per;
  };
  count(entry.notes).forEach((n, date) => add(date, { kind: 'notes', count: n }));
  count(entry.quotes).forEach((n, date) => add(date, { kind: 'quotes', count: n }));

  // Every sitting on a day is one line: the pages and minutes added up.
  const own = sessions.filter((session) => session.bookId === bookId);
  const read = new Map<string, { pages: number; minutes: number; moods: ReadingMood[] }>();
  for (const session of own) {
    const sum = read.get(session.date) ?? { pages: 0, minutes: 0, moods: [] };
    const moods = session.mood && !sum.moods.includes(session.mood) ? [...sum.moods, session.mood] : sum.moods;
    read.set(session.date, { pages: sum.pages + session.pages, minutes: sum.minutes + session.minutes, moods });
  }
  const now = entry.status === 'read' ? pages : entry.page;
  read.forEach((sum, date) => {
    if (!sum.pages && !sum.minutes) return;
    const after = own.filter((session) => session.date > date).reduce((total, session) => total + session.pages, 0);
    const reached = sum.pages > 0 && pages > 0 ? Math.max(0, Math.min(pages, now - after)) : null;
    add(date, { kind: 'read', ...sum, reached });
  });

  return [...days.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, items]) => ({ date, items: items.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)) }));
}
