import { countMoods, type ReadingMood } from '@/data/readingMoods';
import { libraryState, readingBooks } from '@/features/library/libraryStore';
import { isHobby } from '@/features/hobby/hobby';
import { currentDay, onDayChange } from '@/lib/today';

import { type Book, bookById } from './books';
import { localized } from '@/i18n';

// The reader's reading activity: every screen that shows a day, a streak, a
// candle, a calendar or a painting reads it from here, so they all agree.
//
// It is made from two things the reader keeps and nothing else:
// - the reading sessions they logged (a timed session, or moving the
//   bookmark on), and
// - the day each book they marked as read was finished.
//
// A reading day is a day with at least one logged session. A finish alone
// is shown on its day (calendar, board, stats), but does not make it a
// reading day: nothing was logged as read then, and nothing is made up.
//
// The home screen widget is sent the reading days from here and walks the
// streak itself (targets/widget/Snapshot.swift, `reading(on:)`), with the
// same rule as `streakEndingOn` below. Change one, change the other.

// Today and this year, in the phone's time zone. Kept current when the day
// turns over (see lib/today); screens that show them call useToday() so
// they draw again then.
export let TODAY = currentDay();
export let YEAR = Number(TODAY.slice(0, 4));
onDayChange(() => {
  TODAY = currentDay();
  YEAR = Number(TODAY.slice(0, 4));
});

export type Session = { date: string; book: Book; pages: number; minutes: number; mood?: ReadingMood };
export type Finish = { date: string; book: Book };

function parse(date: string): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function dayBefore(date: string): string {
  const day = parse(date);
  day.setUTCDate(day.getUTCDate() - 1);
  return iso(day);
}

function dayAfter(date: string): string {
  const day = parse(date);
  day.setUTCDate(day.getUTCDate() + 1);
  return iso(day);
}

// --- The index ---------------------------------------------------------------

type Activity = {
  sessions: Session[];
  finishes: Finish[];
  sessionsOn: Map<string, Session[]>;
  finishesOn: Map<string, Book[]>;
  // Every reading day, and the same days oldest first.
  days: Set<string>;
  dates: string[];
};

// Worked out once for each version of the library. The library store
// replaces its state on every change, so the same state means the same
// reading, however many screens ask in between.
let built: { from: ReturnType<typeof libraryState>; activity: Activity } | null = null;

function activity(): Activity {
  const library = libraryState();
  if (built?.from === library) return built.activity;

  // Puzzle books are not reading (features/hobby): their days and finishes
  // stay on the hobby shelf, out of streaks, goals, stats and Wrapped.
  const sessions = library.sessions
    .filter((session) => !isHobby(library.entries[session.bookId]))
    .map((session) => ({ ...session, book: bookById(session.bookId) as Book }))
    .filter((session) => !!session.book)
    .sort((a, b) => a.date.localeCompare(b.date));

  // Every dated finish on the reader's shelf, any year. A book marked read
  // without a date is on the shelf but in no year.
  const finishes = Object.entries(library.entries)
    .filter(([, entry]) => entry.status === 'read' && entry.finishedAt && !isHobby(entry))
    .map(([id, entry]) => ({ date: (entry.finishedAt as string).slice(0, 10), book: bookById(id) as Book }))
    .filter((finish) => !!finish.book)
    .sort((a, b) => a.date.localeCompare(b.date));

  const sessionsOn = new Map<string, Session[]>();
  for (const session of sessions) {
    const list = sessionsOn.get(session.date);
    if (list) list.push(session);
    else sessionsOn.set(session.date, [session]);
  }
  const finishesOn = new Map<string, Book[]>();
  for (const finish of finishes) {
    const list = finishesOn.get(finish.date);
    if (list) list.push(finish.book);
    else finishesOn.set(finish.date, [finish.book]);
  }
  // Sessions are in date order, so their days already are.
  const dates = [...sessionsOn.keys()];

  const made = { sessions, finishes, sessionsOn, finishesOn, days: new Set(dates), dates };
  built = { from: library, activity: made };
  return made;
}

// Every reading session the reader has logged, oldest first.
export function allSessions(): Session[] {
  return activity().sessions.slice();
}

// How readings of one book felt, most often first, when the reader said.
export function moodsForBook(bookId: string) {
  return countMoods(activity().sessions.filter((session) => session.book.id === bookId).map((session) => session.mood));
}

// Every dated finish on the reader's shelf, oldest first.
export function allFinishes(): Finish[] {
  return activity().finishes.slice();
}

// --- Reading days ------------------------------------------------------------

// Whether a day ("2026-12-03") is a reading day.
export function readOn(date: string): boolean {
  return activity().days.has(date);
}

export function readToday(): boolean {
  return readOn(TODAY);
}

// Every reading day, oldest first.
export function readingDates(): string[] {
  return activity().dates.slice();
}

// How many days of a month (0 = January) were reading days: the pieces of
// its painting.
export function paintedDays(year: number, month: number): number {
  const { days } = activity();
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const prefix = `${year}-${String(month + 1).padStart(2, '0')}-`;
  let painted = 0;
  for (let day = 1; day <= count; day += 1) {
    if (days.has(prefix + String(day).padStart(2, '0'))) painted += 1;
  }
  return painted;
}

// --- Streaks -----------------------------------------------------------------

// Reading days in a row up to a day: ending on it, or, while it has no
// reading yet, on the day before, so the run is still alive until the day
// is over. The widget mirrors this in Snapshot.swift.
export function streakEndingOn(date: string): number {
  const { days } = activity();
  let day = days.has(date) ? date : dayBefore(date);
  let streak = 0;
  while (days.has(day)) {
    streak += 1;
    day = dayBefore(day);
  }
  return streak;
}

// Consecutive days with some reading, ending today or yesterday.
export function currentStreak(): number {
  return streakEndingOn(TODAY);
}

// The longest run of days in a row among some dates, in any order.
export function longestRun(dates: Iterable<string>): number {
  let best = 0;
  let run = 0;
  let previous = '';
  for (const date of [...new Set(dates)].sort()) {
    run = previous && dayAfter(previous) === date ? run + 1 : 1;
    best = Math.max(best, run);
    previous = date;
  }
  return best;
}

// The longest run of reading days ever.
export function longestStreak(): number {
  return longestRun(activity().dates);
}

export type Candle = { streak: number; best: number; litToday: boolean };

let candleMade: { from: Activity; today: string; candle: Candle } | null = null;

// The reading candle, as the shelf, the week's candles and the reminders
// tell it: how long it has burned, its longest run, and whether today lit
// it. The same object until the reading or the day changes.
export function readingCandle(): Candle {
  const from = activity();
  if (candleMade?.from === from && candleMade.today === TODAY) return candleMade.candle;
  const candle = { streak: currentStreak(), best: longestStreak(), litToday: readToday() };
  candleMade = { from, today: TODAY, candle };
  return candle;
}

// --- Months and weeks --------------------------------------------------------

// In the reader's language, read whenever they are used.
export const monthNames: string[] = localized((strings) => strings.months);
export const weekdayInitials: string[] = localized((strings) => strings.weekdayInitials);
export const weekdayNames: string[] = localized((strings) => strings.weekdays);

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
  const { sessionsOn, finishesOn } = activity();
  const count = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) => {
    const date = iso(new Date(Date.UTC(year, month, index + 1)));
    const own = sessionsOn.get(date) ?? [];
    const done = finishesOn.get(date) ?? [];
    return {
      date,
      sessions: own.slice(),
      finishes: done.slice(),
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
  const reading = days.filter((day) => readOn(day.date));
  return {
    finished: days.flatMap((day) => day.finishes.map((book) => ({ date: day.date, book }))),
    pages: days.reduce((sum, day) => sum + day.pages, 0),
    readingDays: reading.length,
    longestRun: longestRun(reading.map((day) => day.date)),
  };
}

// Monday to Sunday of this week, with whether each was read, and which are
// still to come.
export function thisWeek(): { date: string; read: boolean; future: boolean; today: boolean }[] {
  const { days } = activity();
  const today = parse(TODAY);
  const monday = parse(TODAY);
  monday.setUTCDate(monday.getUTCDate() - weekday(TODAY));
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(monday);
    day.setUTCDate(monday.getUTCDate() + index);
    const date = iso(day);
    return { date, read: days.has(date), future: day > today, today: date === TODAY };
  });
}

// --- The year ----------------------------------------------------------------

// The year Wrapped tells by default: this one, except in January, when last
// year's story is the one people look back on and share.
export function wrappedYear(): number {
  return TODAY.slice(5, 7) === '01' ? YEAR - 1 : YEAR;
}

// Everything the year-end story is told from. Plain numbers only: every
// sentence in Wrapped is a fixed template filled with these.
export function yearInBooks(target: number = YEAR) {
  const { sessions, finishes } = activity();
  const year = sessions.filter((session) => session.date.startsWith(String(target)));
  const finished = finishes.filter((finish) => finish.date.startsWith(String(target)));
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
    library: readingBooks().length,
  };
}
