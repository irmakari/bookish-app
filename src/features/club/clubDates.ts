import { daysBetween, todayIso } from '@/lib/dates';
import { t } from '@/i18n';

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
