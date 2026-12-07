import type { Book } from '@/data/books';
import { fold } from '@/lib/turkish';

// Telling books apart, and ISBNs: plain functions with no screen or store
// behind them, shared by search, the scanner and the hand-added form.

type Titled = Pick<Book, 'title' | 'author'>;

// A title or name as compared: Turkish letters, case and spacing aside.
function key(text: string): string {
  return fold(text).trim().replace(/\s+/g, ' ');
}

// The first name in "Yazar, Çevirmen".
export function firstAuthor(author: string): string {
  return key(author.split(',')[0]);
}

// Same book whatever the edition: title and first author, loosely.
export function sameBook(a: Titled, b: Titled): boolean {
  return key(a.title) === key(b.title) && firstAuthor(a.author) === firstAuthor(b.author);
}

// The book among these with the title typed, and the author too once one
// is typed. Too short a title matches nothing.
export function findTwin<T extends Titled>(books: T[], title: string, author = ''): T | undefined {
  const wanted = key(title);
  if (wanted.length < 3) return undefined;
  const by = author.trim() ? firstAuthor(author) : '';
  return books.find((book) => key(book.title) === wanted && (!by || firstAuthor(book.author) === by));
}

// One of each id, the first kept: the databases sometimes give two
// different books the same ISBN, and the first is the better match.
export function uniqueById<T extends { id: string }>(books: T[]): T[] {
  const seen = new Set<string>();
  return books.filter((book) => (seen.has(book.id) ? false : (seen.add(book.id), true)));
}

// --- ISBN ---------------------------------------------------------------------

function check13(first12: string): number {
  const sum = [...first12].reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10;
}

// A 13-digit ISBN whose last digit checks out.
export function validIsbn(value: string): boolean {
  if (!/^97[89]\d{10}$/.test(value)) return false;
  return check13(value.slice(0, 12)) === Number(value[12]);
}

// An older book's 10-digit ISBN (its last digit may be X) as the 13-digit
// one the databases know it by; null when it does not check out.
export function isbn10To13(value: string): string | null {
  const clean = value.toUpperCase();
  if (!/^\d{9}[\dX]$/.test(clean)) return null;
  const sum = [...clean].reduce((total, char, index) => total + (char === 'X' ? 10 : Number(char)) * (10 - index), 0);
  if (sum % 11 !== 0) return null;
  const body = `978${clean.slice(0, 9)}`;
  return `${body}${check13(body)}`;
}

// What the reader typed or the camera read, as a 13-digit ISBN if it is one.
export function toIsbn13(typed: string): string | null {
  const clean = typed.toUpperCase().replace(/[^0-9X]/g, '');
  if (clean.length === 10) return isbn10To13(clean);
  return validIsbn(clean) ? clean : null;
}

// Keeps what can be part of an ISBN as it is typed: digits, and an X only
// as the tenth character, where a 10-digit ISBN may end with one.
export function isbnInput(text: string): string {
  const chars = text.toUpperCase().replace(/[^0-9X]/g, '');
  const x = chars.indexOf('X');
  if (x === -1) return chars.slice(0, 13);
  return x === 9 ? chars.slice(0, 10) : chars.replace(/X/g, '').slice(0, 13);
}

// --- Search order -------------------------------------------------------------

// The databases match loosely ("calikusu" brings psychology handbooks too).
// Books that match what was typed come first, by how well; those matching
// none of its words are dropped. When nothing matches at all (a typo, an
// ISBN), the databases' own order is kept.
// Words in many titles that say nothing about which book is meant: a
// book matching only "ve" is not a match for "Portakal ve Ekmek".
const LINKING = new Set(['ve', 'ile', 'bir', 'de', 'da', 'and', 'the', 'of', 'a', 'an']);

export function rankByQuery<T extends Titled>(books: T[], query: string): T[] {
  const whole = fold(query).trim();
  const typed = whole.split(/[^a-z0-9]+/).filter((word) => word.length > 1);
  // Only the linking words typed ("the"): they are all there is to go by.
  const words = typed.some((word) => !LINKING.has(word)) ? typed.filter((word) => !LINKING.has(word)) : typed;
  if (!words.length) return books;
  const wordsOf = (text: string) => text.split(/[^a-z0-9]+/).filter(Boolean);
  const score = (book: T) => {
    const title = fold(book.title);
    const titleWords = wordsOf(title);
    const authorWords = wordsOf(fold(book.author));
    let points = title === whole ? 6 : title.startsWith(whole) ? 3 : 0;
    for (const word of words) {
      if (titleWords.some((part) => part === word)) points += 4;
      else if (titleWords.some((part) => part.startsWith(word))) points += 3;
      else if (title.includes(word)) points += 1;
      else if (authorWords.some((part) => part.startsWith(word))) points += 2;
    }
    return points;
  };
  const scored = books.map((book, index) => ({ book, index, points: score(book) }));
  if (!scored.some((entry) => entry.points > 0)) return books;
  return scored
    .filter((entry) => entry.points > 0)
    .sort((a, b) => b.points - a.points || a.index - b.index)
    .map((entry) => entry.book);
}

// Books whose title or author holds what was typed.
export function matchesQuery<T extends Titled>(books: T[], query: string): T[] {
  const needle = fold(query.trim());
  if (!needle) return [];
  return books.filter((book) => fold(book.title).includes(needle) || fold(book.author).includes(needle));
}
