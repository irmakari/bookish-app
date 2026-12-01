import { libraryState } from '@/features/library/libraryStore';
import { daysBetween } from '@/lib/dates';

import { type Book, bookById } from './books';
import { allSessions, iso, monthNames, type Session, TODAY, weekday, weekdayInitials } from './readingLog';

// The reader's reading in numbers, for a month, a year or all of it. Every
// figure comes from two things they already keep: the reading sessions they
// logged and the books they marked as read.

export type Period = { kind: 'month'; year: number; month: number } | { kind: 'year'; year: number } | { kind: 'all' };

export type Finished = { date: string; book: Book; rating?: number; startedAt?: string };
export type Count = { label: string; count: number };

const prefix = (period: Period) =>
  period.kind === 'all'
    ? ''
    : period.kind === 'year'
      ? `${period.year}-`
      : `${period.year}-${String(period.month + 1).padStart(2, '0')}-`;

export function periodLabel(period: Period): string {
  if (period.kind === 'all') return 'Tüm zamanlar';
  if (period.kind === 'year') return String(period.year);
  return `${monthNames[period.month]} ${period.year}`;
}

export function currentPeriod(kind: Period['kind']): Period {
  const year = Number(TODAY.slice(0, 4));
  if (kind === 'all') return { kind };
  if (kind === 'year') return { kind, year };
  return { kind, year, month: Number(TODAY.slice(5, 7)) - 1 };
}

// The month or year before or after; null past today, and for "all".
export function stepPeriod(period: Period, by: -1 | 1): Period | null {
  if (period.kind === 'all') return null;
  const next: Period =
    period.kind === 'year'
      ? { kind: 'year', year: period.year + by }
      : {
          kind: 'month',
          year: period.year + Math.floor((period.month + by) / 12),
          month: (period.month + by + 12) % 12,
        };
  const length = prefix(next).length;
  if (prefix(next) > TODAY.slice(0, length)) return null;
  // Nor back past the first thing the reader ever logged.
  return prefix(next) < firstDate().slice(0, length) ? null : next;
}

function firstDate(): string {
  const dates = [...allSessions().map((session) => session.date), ...everyFinish().map((finish) => finish.date), TODAY];
  return dates.sort()[0];
}

// "1940'lar", "1950'ler": the plural follows how the number is said.
function decadeLabel(year: number): string {
  const decade = Math.floor(year / 10) * 10;
  const back = [10, 30, 40, 60, 90].includes(decade % 100);
  return `${decade}'${back ? 'lar' : 'ler'}`;
}

export type Rated = { book: Book; rating: number; date: string };

// Whether a day ("2026-12-01") falls in a month, a year, or all time.
export function inPeriod(date: string, period: Period): boolean {
  return date.startsWith(prefix(period));
}

// Every book the reader gave stars to, best first. A rating keeps no date of
// its own, so it is placed when the book was read: the day it was finished,
// else the day it was started, else the day it went on the shelf.
export function everyRating(): Rated[] {
  return Object.entries(libraryState().entries)
    .filter(([, entry]) => !!entry.rating)
    .map(([id, entry]) => ({
      book: bookById(id) as Book,
      rating: entry.rating as number,
      date: (entry.finishedAt ?? entry.startedAt ?? entry.addedAt).slice(0, 10),
    }))
    .filter((rated) => !!rated.book)
    .sort((a, b) => b.rating - a.rating || b.date.localeCompare(a.date));
}

// Every book marked as read, by the day it was finished.
export function everyFinish(): Finished[] {
  return Object.entries(libraryState().entries)
    .filter(([, entry]) => entry.status === 'read' && entry.finishedAt)
    .map(([id, entry]) => ({
      date: (entry.finishedAt as string).slice(0, 10),
      book: bookById(id) as Book,
      rating: entry.rating,
      startedAt: entry.startedAt?.slice(0, 10),
    }))
    .filter((finish) => !!finish.book)
    .sort((a, b) => a.date.localeCompare(b.date));
}

function tally(values: string[], limit: number): Count[] {
  const counts = new Map<string, number>();
  for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'tr'))
    .slice(0, limit);
}

// The longest run of days in a row among these dates.
function longestRun(dates: string[]): number {
  let best = 0;
  let run = 0;
  let previous = '';
  for (const date of [...new Set(dates)].sort()) {
    run = previous && daysBetween(previous, date) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}

function totals(sessions: Session[], finished: Finished[]) {
  return {
    books: finished.length,
    pages: sessions.reduce((sum, session) => sum + session.pages, 0),
    hours: Math.round(sessions.reduce((sum, session) => sum + session.minutes, 0) / 60),
    days: new Set(sessions.map((session) => session.date)).size,
  };
}

// Pages read over the period: by day in a month, by month in a year, by year overall.
function pagesOverTime(period: Period, sessions: Session[]): { title: string; bars: Count[] } {
  const sum = (match: (session: Session) => boolean) =>
    sessions.filter(match).reduce((total, session) => total + session.pages, 0);
  if (period.kind === 'month') {
    const days = new Date(Date.UTC(period.year, period.month + 1, 0)).getUTCDate();
    return {
      title: 'Günlere göre sayfa',
      bars: Array.from({ length: days }, (_, index) => {
        const date = iso(new Date(Date.UTC(period.year, period.month, index + 1)));
        const day = index + 1;
        return { label: day === 1 || day % 5 === 0 ? String(day) : '', count: sum((session) => session.date === date) };
      }),
    };
  }
  if (period.kind === 'year') {
    return {
      title: 'Aylara göre sayfa',
      bars: monthNames.map((name, month) => ({
        label: name.slice(0, 1),
        count: sum((session) => Number(session.date.slice(5, 7)) === month + 1),
      })),
    };
  }
  const years = [...new Set(sessions.map((session) => session.date.slice(0, 4)))].sort();
  return {
    title: 'Yıllara göre sayfa',
    bars: years.map((year) => ({ label: year, count: sum((session) => session.date.startsWith(year)) })),
  };
}

export function statsFor(period: Period) {
  const within = (date: string, of: Period) => date.startsWith(prefix(of));
  const sessions = allSessions().filter((session) => within(session.date, period));
  const finished = everyFinish().filter((finish) => within(finish.date, period));
  const now = totals(sessions, finished);

  // The same numbers for the month or year before, to say how this one compares.
  const before = stepPeriod(period, -1);
  const earlier =
    before && period.kind !== 'all'
      ? totals(
          allSessions().filter((session) => within(session.date, before)),
          everyFinish().filter((finish) => within(finish.date, before)),
        )
      : null;

  const rated = finished.filter((finish) => finish.rating);
  const ratings = [1, 2, 3, 4, 5].map((stars) => ({
    label: String(stars),
    count: rated.filter((finish) => Math.round(finish.rating as number) === stars).length,
  }));

  const byLength = [...finished].sort((a, b) => a.book.pages - b.book.pages);
  const timed = finished.filter((finish) => finish.startedAt && finish.startedAt <= finish.date);

  return {
    period,
    ...now,
    earlier,
    finished,
    overTime: pagesOverTime(period, sessions),
    weekdays: weekdayInitials.map((label, index) => ({
      label,
      count: sessions.filter((session) => weekday(session.date) === index).reduce((sum, session) => sum + session.pages, 0),
    })),
    ratings,
    averageRating: rated.length ? rated.reduce((sum, finish) => sum + (finish.rating as number), 0) / rated.length : null,
    authors: tally(
      finished.map((finish) => finish.book.author.split(',')[0].trim()),
      5,
    ),
    publishers: tally(
      finished.map((finish) => finish.book.publisher),
      5,
    ),
    lengths: [
      { label: '200 sayfadan kısa', count: finished.filter((finish) => finish.book.pages < 200).length },
      { label: '200–400 sayfa', count: finished.filter((finish) => finish.book.pages >= 200 && finish.book.pages <= 400).length },
      { label: '400 sayfadan uzun', count: finished.filter((finish) => finish.book.pages > 400).length },
    ],
    shortest: byLength[0]?.book ?? null,
    longest: byLength.length > 1 ? byLength[byLength.length - 1].book : null,
    decades: tally(
      finished.filter((finish) => finish.book.year > 0).map((finish) => decadeLabel(finish.book.year)),
      20,
    ).sort((a, b) => a.label.localeCompare(b.label)),
    pace: {
      // Days from starting a book to finishing it, counting both ends.
      daysPerBook: timed.length
        ? Math.round(timed.reduce((sum, finish) => sum + daysBetween(finish.startedAt as string, finish.date) + 1, 0) / timed.length)
        : null,
      pagesPerDay: now.days ? Math.round(now.pages / now.days) : null,
      longestRun: longestRun(sessions.map((session) => session.date)),
    },
  };
}

