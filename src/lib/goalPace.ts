import { daysBetween } from '@/lib/dates';

// Days left in the year after the given day.
export function daysLeftInYear(today: string): number {
  return daysBetween(today, `${today.slice(0, 4)}-12-31`);
}

// Whether the books left still fit at an easy pace, about a week a book.
// Only then is it honest to tell the reader there is no hurry.
export function noHurry(booksLeft: number, daysLeft: number): boolean {
  return booksLeft <= 0 || daysLeft >= booksLeft * 7;
}
