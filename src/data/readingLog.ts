import { libraryState, myBooks } from '@/features/library/libraryStore';
import { currentDay, onDayChange } from '@/lib/today';

import { type Book, bookById } from './books';

// Today and this year, in the phone's time zone. Kept current when the day
// turns over (see lib/today); screens that show them call useToday() so
// they draw again then.
export let TODAY = currentDay();
export let YEAR = Number(TODAY.slice(0, 4));
onDayChange(() => {
  TODAY = currentDay();
  YEAR = Number(TODAY.slice(0, 4));
});

export type Session = { date: string; book: Book; pages: number; minutes: number };
export type Finish = { date: string; book: Book };

function parse(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Every reading session the reader has logged.
export function allSessions(): Session[] {
  return libraryState()
    .sessions.map((session) => ({ ...session, book: bookById(session.bookId) as Book }))
    .filter((session) => !!session.book)
    .sort((a, b) => a.date.localeCompare(b.date));
}

// Every dated finish on the reader's shelf, any year. A book marked read
// without a date is on the shelf but in no year.
export function allFinishes(): Finish[] {
  const { entries } = libraryState();
  return Object.entries(entries)
    .filter(([, entry]) => entry.status === 'read' && entry.finishedAt)
    .map(([id, entry]) => ({ date: entry.finishedAt as string, book: bookById(id) as Book }))
    .filter((finish) => !!finish.book)
    .sort((a, b) => a.date.localeCompare(b.date));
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
  // Every book finished that day; `finished` is the first, shown as the stamp.
  finishes: Book[];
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
    const done = finishes.filter((finish) => finish.date === date).map((finish) => finish.book);
    return {
      date,
      sessions: own,
      finishes: done,
      finished: done[0] ?? null,
      pages: own.reduce((sum, session) => sum + session.pages, 0),
    };
  });
}

// How far into a book the reader was by the end of a day, from 0 to 1.
// Counted back from where they are now (or the last page, once finished)
// by taking off what they logged after that day, so reading done before
// anything was logged still counts.
export function progressOn(book: Book, date: string): number {
  const entry = libraryState().entries[book.id];
  if (!entry || !book.pages) return 0;
  const finished = entry.status === 'read' && entry.finishedAt ? entry.finishedAt.slice(0, 10) : null;
  if (finished && date >= finished) return 1;
  const now = finished ? book.pages : entry.page;
  const after = libraryState()
    .sessions.filter((session) => session.bookId === book.id && session.date > date)
    .reduce((sum, session) => sum + session.pages, 0);
  return Math.max(0, Math.min(1, (now - after) / book.pages));
}

// The different books touched on a day.
export function booksOn(day: Day): number {
  const ids = new Set(day.sessions.map((session) => session.book.id));
  day.finishes.forEach((book) => ids.add(book.id));
  return ids.size;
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
    finished: days.flatMap((day) => day.finishes.map((book) => ({ date: day.date, book }))),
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

// The year Wrapped tells by default: this one, except in January, when last
// year's story is the one people look back on and share.
export function wrappedYear(): number {
  return TODAY.slice(5, 7) === '01' ? YEAR - 1 : YEAR;
}

// Everything the year-end story is told from. Plain numbers only: every
// sentence in Wrapped is a fixed template filled with these.
export function yearInBooks(target: number = YEAR) {
  const year = allSessions().filter((session) => session.date.startsWith(String(target)));
  const finished = allFinishes().filter((finish) => finish.date.startsWith(String(target)));
  const pages = year.reduce((sum, session) => sum + session.pages, 0);
  const minutes = year.reduce((sum, session) => sum + session.minutes, 0);

  const byMonth = monthNames.map((_, month) =>
    year
      .filter((session) => Number(session.date.slice(5, 7)) === month + 1)
      .reduce((sum, session) => sum + session.pages, 0),
  );
  // None when nothing was logged, rather than January by default.
  const topMonth = Math.max(...byMonth) > 0 ? byMonth.indexOf(Math.max(...byMonth)) : null;

  const byWeekday = weekdayNames.map((_, index) =>
    year.filter((session) => weekday(session.date) === index).reduce((sum, session) => sum + session.pages, 0),
  );
  const topWeekday = Math.max(...byWeekday) > 0 ? byWeekday.indexOf(Math.max(...byWeekday)) : null;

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

// Whether any reading was logged on a day.
export function readOn(date: string): boolean {
  return allSessions().some((session) => session.date === date);
}

export function readToday(): boolean {
  return readOn(TODAY);
}

// The longest run of reading days this year.
export function longestStreak(): number {
  const days = [...new Set(allSessions().map((session) => session.date))].sort();
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const date of days) {
    if (previous) {
      const next = parse(previous);
      next.setUTCDate(next.getUTCDate() + 1);
      run = iso(next) === date ? run + 1 : 1;
    } else {
      run = 1;
    }
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}

// Monday to Sunday of this week, with whether each was read, and which are
// still to come.
export function thisWeek(): { date: string; read: boolean; future: boolean; today: boolean }[] {
  const today = parse(TODAY);
  const monday = parse(TODAY);
  monday.setUTCDate(monday.getUTCDate() - weekday(TODAY));
  const read = new Set(allSessions().map((session) => session.date));
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setUTCDate(monday.getUTCDate() + index);
    const date = iso(day);
    return { date, read: read.has(date), future: day > today, today: date === TODAY };
  });
}
