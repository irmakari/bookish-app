import { daysBetween, todayIso } from '@/lib/dates';
import { locale, t } from '@/i18n';

// How long the club has left with its book, for the card and the club page.
export function daysLeftLabel(endsOn?: string, today: string = todayIso()): string | null {
  if (!endsOn) return null;
  const left = daysBetween(today, endsOn);
  if (left > 1) return t().clubs.daysLeft(left);
  if (left === 1) return t().clubs.endsTomorrow;
  if (left === 0) return t().clubs.endsToday;
  return t().clubs.ended;
}

// The page the club should be on today, if it read evenly to its end date.
export function pageDueToday(
  clubBook: { startsOn: string; endsOn?: string },
  pages: number,
  today: string = todayIso(),
): number | null {
  if (!clubBook.endsOn) return null;
  const span = daysBetween(clubBook.startsOn, clubBook.endsOn);
  if (span <= 0) return pages;
  const gone = Math.min(span, Math.max(0, daysBetween(clubBook.startsOn, today)));
  return Math.round((pages * gone) / span);
}

// What the phone's reminder says about a club on a day, if anything: three
// days before the club's date for its book, and on the day itself, while the
// reader has not finished the book. The last day comes before the day's
// other reminders (urgent); three days ahead takes its turn with them.
export function clubReminder(
  club: { name: string; current?: { endsOn?: string } },
  book: { title: string; pages: number },
  page: number,
  iso: string,
): { message: { title: string; body: string }; urgent: boolean } | null {
  const endsOn = club.current?.endsOn;
  if (!endsOn) return null;
  if (book.pages > 0 && page >= book.pages) return null;
  const s = t().reminders;
  const pagesLeft = book.pages - page;
  const left = book.pages > 0 ? t().units.pages(pagesLeft, pagesLeft.toLocaleString(locale())) : null;
  const days = daysBetween(iso, endsOn);
  if (days === 0) return { message: { title: s.clubLastDayTitle(club.name), body: s.clubLastDayBody(book.title, left) }, urgent: true };
  if (days === 3) return { message: { title: club.name, body: s.clubThreeDays(book.title, left) }, urgent: false };
  return null;
}
