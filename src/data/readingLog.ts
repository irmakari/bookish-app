import { libraryState, myBooks } from '@/features/library/libraryStore';

import { type Book, bookById } from './books';

// The prototype's "today". Everything in the log happens on or before it.
export const TODAY = '2026-11-29';
export const YEAR = 2026;

// When each book was picked up and, for finished ones, put down.
type Period = { bookId: string; start: string; end?: string };

const periods: Period[] = [
  { bookId: 'donusum', start: '2026-01-03', end: '2026-01-06' },
  { bookId: 'kucuk-prens', start: '2026-01-14', end: '2026-01-18' },
  { bookId: 'kurk-mantolu-madonna', start: '2026-01-27', end: '2026-02-09' },
  { bookId: 'semaver', start: '2026-02-15', end: '2026-02-22' },
  { bookId: 'icimizdeki-seytan', start: '2026-02-26', end: '2026-03-14' },
  { bookId: 'beyaz-dis', start: '2026-03-18', end: '2026-04-04' },
  { bookId: 'yuzyillik-yalnizlik', start: '2026-04-08', end: '2026-05-10' },
  { bookId: 'puslu-kitalar-atlasi', start: '2026-05-14', end: '2026-06-01' },
  { bookId: 'calikusu', start: '2026-06-04', end: '2026-07-12' },
  { bookId: 'masumiyet-muzesi', start: '2026-07-15', end: '2026-08-30' },
  { bookId: 'suc-ve-ceza', start: '2026-09-02', end: '2026-10-18' },
  { bookId: 'tutunamayanlar', start: '2026-10-22' },
  { bookId: 'aylak-adam', start: '2026-11-02', end: '2026-11-08' },
  { bookId: 'anayurt-oteli', start: '2026-11-10', end: '2026-11-13' },
  { bookId: 'sinekli-bakkal', start: '2026-11-14', end: '2026-11-27' },
  { bookId: 'huzur', start: '2026-11-20' },
];

export type Session = { date: string; book: Book; pages: number; minutes: number };
export type Finish = { date: string; book: Book };

function parse(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysBetween(start: string, end: string): string[] {
  const days: string[] = [];
  for (let day = parse(start); day <= parse(end); day.setUTCDate(day.getUTCDate() + 1)) {
    days.push(iso(day));
  }
  return days;
}

// A stable 0–1 number per string, so the same days are skipped every time.
function noise(key: string): number {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return ((hash >>> 0) % 1000) / 1000;
}

function buildSessions(): Session[] {
  const sessions: Session[] = [];
  for (const period of periods) {
    const book = bookById(period.bookId);
    if (!book) continue;
    const range = daysBetween(period.start, period.end ?? TODAY);
    // Most days, not every day; the first and last always.
    const days = range.filter(
      (day, index) => index === 0 || index === range.length - 1 || noise(day + book.id) < 0.78,
    );
    const total = period.end ? book.pages : (book.page ?? 0);
    const weights = days.map((day) => 0.5 + noise(book.id + day));
    const sum = weights.reduce((a, b) => a + b, 0);
    days.forEach((date, index) => {
      const pages = Math.max(4, Math.round((total * weights[index]) / sum));
      // About a minute and a half a page, give or take.
      sessions.push({ date, book, pages, minutes: Math.round(pages * (1.2 + noise(date) * 0.6)) });
    });
  }
  return sessions.sort((a, b) => a.date.localeCompare(b.date));
}

const pastSessions = buildSessions();

const pastFinishes: Finish[] = periods
  .filter((period) => period.end)
  .map((period) => ({ date: period.end as string, book: bookById(period.bookId) as Book }))
  .filter((finish) => !!finish.book);

// The mock history plus whatever the reader has logged in the app.
export function allSessions(): Session[] {
  const logged = libraryState()
    .sessions.map((session) => ({ ...session, book: bookById(session.bookId) as Book }))
    .filter((session) => !!session.book);
  return [...pastSessions, ...logged].sort((a, b) => a.date.localeCompare(b.date));
}

// Finished books: the history, and any the reader marked read since,
// unless they have taken the book off "read" again.
export function allFinishes(): Finish[] {
  const { entries } = libraryState();
  const kept = pastFinishes.filter((finish) => !entries[finish.book.id] || entries[finish.book.id].status === 'read');
  const known = new Set(kept.map((finish) => finish.book.id));
  const fresh = Object.entries(entries)
    .filter(([id, entry]) => entry.status === 'read' && entry.finishedAt && !known.has(id))
    .map(([id, entry]) => ({ date: entry.finishedAt as string, book: bookById(id) as Book }))
    .filter((finish) => !!finish.book && finish.date >= `${YEAR}-01-01`);
  return [...kept, ...fresh].sort((a, b) => a.date.localeCompare(b.date));
}

export const monthNames = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

export const weekdayInitials = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
export const weekdayNames = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

// "16 Mart", as written under a polaroid.
export function shortDate(date: string): string {
  const day = parse(date);
  return `${day.getUTCDate()} ${monthNames[day.getUTCMonth()]}`;
}

// Monday-first index of the week day.
export function weekday(date: string): number {
  return (parse(date).getUTCDay() + 6) % 7;
}

export type Day = {
  date: string;
  sessions: Session[];
  finished: Book | null;
  pages: number;
};

export function daysOfMonth(year: number, month: number): Day[] {
  const sessions = allSessions();
  const finishes = allFinishes();
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => {
    const date = iso(new Date(Date.UTC(year, month, index + 1)));
    const own = sessions.filter((session) => session.date === date);
    return {
      date,
      sessions: own,
      finished: finishes.find((finish) => finish.date === date)?.book ?? null,
      pages: own.reduce((sum, session) => sum + session.pages, 0),
    };
  });
}

// The book most read on a day, for the colour of its square.
export function mainBook(day: Day): Book | null {
  if (day.finished) return day.finished;
  const top = [...day.sessions].sort((a, b) => b.pages - a.pages)[0];
  return top?.book ?? null;
}

export function monthStats(year: number, month: number) {
  const days = daysOfMonth(year, month);
  const reading = days.filter((day) => day.sessions.length > 0);
  let longest = 0;
  let run = 0;
  for (const day of days) {
    run = day.sessions.length ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return {
    finished: days.filter((day) => day.finished).map((day) => ({ date: day.date, book: day.finished as Book })),
    pages: days.reduce((sum, day) => sum + day.pages, 0),
    readingDays: reading.length,
    longestRun: longest,
  };
}

// Consecutive days with some reading, ending today or yesterday.
export function currentStreak(): number {
  const read = new Set(allSessions().map((session) => session.date));
  const day = parse(TODAY);
  if (!read.has(iso(day))) day.setUTCDate(day.getUTCDate() - 1);
  let streak = 0;
  while (read.has(iso(day))) {
    streak += 1;
    day.setUTCDate(day.getUTCDate() - 1);
  }
  return streak;
}

// Everything the year-end story is told from. Plain numbers only: every
// sentence in Wrapped is a fixed template filled with these.
export function yearInBooks() {
  const year = allSessions().filter((session) => session.date.startsWith(String(YEAR)));
  const finished = allFinishes().filter((finish) => finish.date.startsWith(String(YEAR)));
  const pages = year.reduce((sum, session) => sum + session.pages, 0);
  const minutes = year.reduce((sum, session) => sum + session.minutes, 0);

  const byMonth = monthNames.map((_, month) =>
    year
      .filter((session) => Number(session.date.slice(5, 7)) === month + 1)
      .reduce((sum, session) => sum + session.pages, 0),
  );
  const topMonth = byMonth.indexOf(Math.max(...byMonth));

  const byWeekday = weekdayNames.map((_, index) =>
    year.filter((session) => weekday(session.date) === index).reduce((sum, session) => sum + session.pages, 0),
  );
  const topWeekday = byWeekday.indexOf(Math.max(...byWeekday));

  const authors = new Map<string, number>();
  finished.forEach((finish) => authors.set(finish.book.author, (authors.get(finish.book.author) ?? 0) + 1));
  const topAuthor = [...authors.entries()].sort((a, b) => b[1] - a[1])[0];

  const longest = [...finished].sort((a, b) => b.book.pages - a.book.pages)[0];
  const shortest = [...finished].sort((a, b) => a.book.pages - b.book.pages)[0];
  const fiveStars = finished.filter((finish) => finish.book.rating === 5);

  return {
    finished,
    pages,
    hours: Math.round(minutes / 60),
    readingDays: new Set(year.map((session) => session.date)).size,
    byMonth,
    topMonth,
    byWeekday,
    topWeekday,
    topAuthor: topAuthor ? { name: topAuthor[0], count: topAuthor[1] } : null,
    longest: longest?.book ?? null,
    shortest: shortest?.book ?? null,
    fiveStars: fiveStars.map((finish) => finish.book),
    palette: finished.map((finish) => finish.book),
    library: myBooks().length,
  };
}
