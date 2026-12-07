import type { Book, BookFormat, SpineStyle } from '@/data/books';
import { rememberBooks } from '@/features/library/libraryStore';
import { supabase } from '@/lib/supabase';
import { fold } from '@/lib/turkish';

// Books found online, through the book-search function on the server
// (Google Books, then Open Library). Found books are remembered so the rest
// of the app can open them by id like any other.

export type Found = {
  id: string;
  title: string;
  author: string;
  pages: number | null;
  year: number | null;
  publisher: string;
  isbn: string | null;
  cover: string | null;
  description?: string;
};

// Until colours are taken from the cover, each book gets one of these,
// always the same one for the same book.
const spines: [string, string][] = [
  ['#8E2F2A', '#F3E3C8'],
  ['#2E4A3B', '#E9DFC7'],
  ['#1F2A36', '#E6D3A8'],
  ['#C8A15A', '#2A1F1A'],
  ['#5E8C8A', '#F4EDE2'],
  ['#B5485D', '#F7E6DC'],
  ['#3A2E4F', '#E8D9B5'],
  ['#D9822B', '#2A1F1A'],
  ['#E8E4DA', '#2A1F1A'],
  ['#7D5A3C', '#F4EDE2'],
];
const styles: SpineStyle[] = ['plain', 'banded', 'classic'];

function hash(text: string): number {
  let h = 0;
  for (const char of text) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return h;
}

// A book from what is known about it, with a spine picked for it; also for
// books read from an import rather than found online.
export function toBook(found: Found): Book {
  const h = hash(found.id);
  const [spine, ink] = spines[h % spines.length];
  const pages = found.pages ?? 240;
  const format: BookFormat = pages < 140 ? 'pocket' : pages > 520 ? 'tall' : 'standard';
  return {
    id: found.id,
    title: found.title,
    author: found.author,
    pages,
    format,
    spine,
    ink,
    spineStyle: styles[(h >> 4) % styles.length],
    status: 'none',
    idleDays: 0,
    year: found.year ?? 0,
    publisher: found.publisher,
    isbn: found.isbn ?? undefined,
    coverUri: found.cover ?? undefined,
    description: found.description || undefined,
  };
}

// Answers already fetched this session, so the same search is asked once.
const answers = new Map<string, Promise<Book[]>>();
const MAX_ANSWERS = 50;

function ask(body: { q: string } | { isbn: string }): Promise<Book[]> {
  const key = 'isbn' in body ? `isbn:${body.isbn}` : `q:${body.q.toLocaleLowerCase('tr-TR')}`;
  const known = answers.get(key);
  if (known) {
    if (__DEV__) console.log(`[book-search] from memory ${key}`);
    return known;
  }
  if (__DEV__) console.log(`[book-search] request ${key} at ${new Date().toISOString().slice(11, 23)}`);
  const answer = supabase.functions.invoke<{ results: Found[] }>('book-search', { body }).then(({ data, error }) => {
    if (error) throw error;
    const found = (data?.results ?? []).map(toBook);
    rememberBooks(found);
    return found;
  });
  answers.set(key, answer);
  // A failed search is tried again next time; the oldest answers make room.
  answer.catch(() => answers.delete(key));
  if (answers.size > MAX_ANSWERS) answers.delete(answers.keys().next().value as string);
  return answer;
}

export function searchBooks(query: string): Promise<Book[]> {
  return ask({ q: query.trim() });
}

// The databases match loosely ("calikusu" brings psychology handbooks too).
// Books that match what was typed come first, by how well; those matching
// none of its words are dropped. When nothing matches at all (a typo, an
// ISBN), the databases' own order is kept.
export function rankByQuery(books: Book[], query: string): Book[] {
  const whole = fold(query).trim();
  const words = whole.split(/[^a-z0-9]+/).filter((word) => word.length > 1);
  if (!words.length) return books;
  const wordsOf = (text: string) => text.split(/[^a-z0-9]+/).filter(Boolean);
  const score = (book: Book) => {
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

export async function findByIsbn(isbn: string): Promise<Book | null> {
  const [first] = await ask({ isbn });
  return first ?? null;
}

// A 13-digit ISBN whose last digit checks out.
export function validIsbn(value: string): boolean {
  if (!/^97[89]\d{10}$/.test(value)) return false;
  const sum = [...value.slice(0, 12)].reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(value[12]);
}
