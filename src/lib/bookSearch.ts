import type { Book, BookFormat, SpineStyle } from '@/data/books';
import { bookFromRow, rememberBooks } from '@/features/library/libraryStore';
import { currentLanguage } from '@/i18n/language';
import { supabase } from '@/lib/supabase';
import { sameBook, uniqueById } from '@/lib/bookMatch';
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

function ask(query: { q: string } | { isbn: string }): Promise<Book[]> {
  // Editions in the app's language come first.
  const lang = currentLanguage();
  const body = { ...query, lang };
  const key = 'isbn' in query ? `isbn:${query.isbn}` : `${lang}:q:${query.q.toLocaleLowerCase('tr-TR')}`;
  const known = answers.get(key);
  if (known) {
    if (__DEV__) console.log(`[book-search] from memory ${key}`);
    return known;
  }
  if (__DEV__) console.log(`[book-search] request ${key} at ${new Date().toISOString().slice(11, 23)}`);
  const answer = supabase.functions.invoke<{ results: Found[] }>('book-search', { body }).then(({ data, error }) => {
    if (error) throw error;
    // One book per id: two different books sent under the same ISBN would
    // otherwise show one and shelve the other.
    const found = uniqueById((data?.results ?? []).map(toBook));
    rememberBooks(found);
    return found;
  });
  answers.set(key, answer);
  // A failed search is tried again next time; the oldest answers make room.
  answer.catch(() => answers.delete(key));
  if (answers.size > MAX_ANSWERS) answers.delete(answers.keys().next().value as string);
  return answer;
}

// The databases, and the app's own catalogue: books readers added by hand,
// which the databases do not have. A catalogue book comes first, so a
// reader finds the copy others already shelve.
export async function searchBooks(query: string): Promise<Book[]> {
  const q = query.trim();
  const [shared, online] = await Promise.all([searchCatalogue(q).catch(() => [] as Book[]), ask({ q })]);
  return [...shared, ...online.filter((book) => !shared.some((mine) => mine.id === book.id || sameBook(mine, book)))];
}

// Letters a reader may type either way: "bicagi" for "bıçağı". The database
// is asked loosely, with any letter in their place; the words are then
// checked here the way the app compares, Turkish letters and case aside.
const EITHER_WAY = /[cçgğiıİIoösşuü]/gi;

async function searchCatalogue(query: string): Promise<Book[]> {
  const words = fold(query)
    .split(/[^a-z0-9çğıöşü]+/)
    .filter((word) => word.length > 1);
  if (!words.length) return [];
  // The longest word narrows the rows the most.
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a));
  const pattern = `%${longest.replace(EITHER_WAY, '_')}%`;
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .or(`title.ilike.${pattern},author.ilike.${pattern}`)
    .limit(40);
  if (error) throw error;
  const books = (data ?? [])
    .map(bookFromRow)
    .filter((book) => {
      const text = fold(`${book.title} ${book.author}`);
      return words.every((word) => text.includes(word));
    });
  rememberBooks(books);
  return books;
}

// The book with this ISBN. The databases may also send books near it; the
// one carrying the very ISBN asked for wins.
// `spelling`: also look the title up, as the sources often drop the
// letters only Turkish has ("Ates ve Kan"); another edition of the same
// book may have them. Left out for an import, where it would double the
// calls for every row.
export async function findByIsbn(isbn: string, options: { spelling?: boolean } = {}): Promise<Book | null> {
  const books = await ask({ isbn });
  const book = books.find((each) => each.isbn === isbn) ?? books[0] ?? null;
  return book && options.spelling ? withTurkishLetters(book) : book;
}

const turkishLetters = (text: string) => (text.match(/[çğıöşüÇĞİÖŞÜ]/g) ?? []).length;

// The same words with more Turkish letters, else the text as it is.
const betterSpelling = (kept: string, other: string) =>
  fold(kept) === fold(other) && turkishLetters(other) > turkishLetters(kept) ? other : kept;

async function withTurkishLetters(book: Book): Promise<Book> {
  const others = await searchBooks(`${book.title} ${book.author.split(',')[0]}`).catch(() => [] as Book[]);
  const twins = others.filter((other) => other.id !== book.id && sameBook(other, book));
  if (!twins.length) return book;
  const title = twins.reduce((best, other) => betterSpelling(best, other.title), book.title);
  const author = twins.reduce((best, other) => betterSpelling(best, other.author), book.author);
  if (title === book.title && author === book.author) return book;
  const better = { ...book, title, author };
  rememberBooks([better]);
  return better;
}

