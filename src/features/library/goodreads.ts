import { type Book, bookById, catalogue } from '@/data/books';
import { validIsbn } from '@/lib/bookMatch';
import { findByIsbn, toBook } from '@/lib/bookSearch';

import { type Entry, type ImportItem, importBooks, libraryState } from './libraryStore';

// Reading a library exported from Goodreads (goodreads.com → My Books →
// Import and export → Export Library), a CSV file with one book per line.

export type GoodreadsRow = {
  goodreadsId: string;
  title: string;
  author: string;
  isbn: string | null;
  rating?: number;
  pages: number | null;
  year: number | null;
  publisher: string;
  status: Entry['status'];
  addedAt?: string;
  finishedAt?: string;
};

// The rows of a CSV file. Fields may be quoted, and a quoted field may hold
// commas, line breaks and doubled quotes.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const body = text.replace(/^﻿/, '');
  for (let i = 0; i < body.length; i++) {
    const char = body[i];
    if (quoted) {
      if (char === '"' && body[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && body[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((cells) => cells.some((cell) => cell.trim()));
}

// Goodreads writes ISBNs as ="9789750719387" so spreadsheets keep the zeros.
const cleanIsbn = (value: string) => value.replace(/[^0-9X]/gi, '') || null;
// "2019/03/16" → "2019-03-16".
const cleanDate = (value: string) => (/^\d{4}\/\d{2}\/\d{2}$/.test(value.trim()) ? value.trim().replace(/\//g, '-') : undefined);
const toNumber = (value: string) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : null;
};

// Goodreads' three shelves, and the usual names for a "did not finish" one.
function statusOf(shelf: string): Entry['status'] {
  const name = shelf.trim().toLowerCase();
  if (name === 'read') return 'read';
  if (name === 'currently-reading') return 'reading';
  if (/(dnf|did-not-finish|abandon|yarim|bırak|birak)/.test(name)) return 'dnf';
  return 'tbr';
}

// The books in a Goodreads export, or null when the file is not one.
export function readGoodreads(text: string): GoodreadsRow[] | null {
  const [header, ...lines] = parseCsv(text);
  if (!header) return null;
  const column = (name: string) => header.findIndex((cell) => cell.trim() === name);
  const at = {
    id: column('Book Id'),
    title: column('Title'),
    author: column('Author'),
    isbn: column('ISBN'),
    isbn13: column('ISBN13'),
    rating: column('My Rating'),
    publisher: column('Publisher'),
    pages: column('Number of Pages'),
    year: column('Original Publication Year'),
    published: column('Year Published'),
    read: column('Date Read'),
    added: column('Date Added'),
    shelf: column('Exclusive Shelf'),
  };
  if (at.title < 0 || at.author < 0 || at.shelf < 0) return null;
  const cell = (cells: string[], index: number) => (index >= 0 ? (cells[index] ?? '').trim() : '');

  return lines
    .map((cells, index): GoodreadsRow => {
      const rating = toNumber(cell(cells, at.rating));
      return {
        goodreadsId: cell(cells, at.id) || String(index),
        title: cell(cells, at.title),
        author: cell(cells, at.author),
        isbn: cleanIsbn(cell(cells, at.isbn13)) ?? cleanIsbn(cell(cells, at.isbn)),
        rating: rating && rating <= 5 ? rating : undefined,
        pages: toNumber(cell(cells, at.pages)),
        year: toNumber(cell(cells, at.published)) ?? toNumber(cell(cells, at.year)),
        publisher: cell(cells, at.publisher),
        status: statusOf(cell(cells, at.shelf)),
        addedAt: cleanDate(cell(cells, at.added)),
        finishedAt: cleanDate(cell(cells, at.read)),
      };
    })
    .filter((row) => row.title && row.author);
}

// Title and first author, folded, so the same book matches across catalogues.
const fold = (text: string) =>
  text.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, ' ').trim();
// Goodreads adds the series to the title: "Dune (Dune, #1)".
const keyOf = (title: string, author: string) => `${fold(title.replace(/\s*\([^)]*#\d+[^)]*\)\s*$/, ''))}|${fold(author.split(',')[0])}`;

// What an import would do, before anything is changed.
export function summarise(rows: GoodreadsRow[]) {
  const shelved = new Set(
    Object.keys(libraryState().entries)
      .map((id) => bookById(id))
      .filter((book): book is Book => !!book)
      .map((book) => keyOf(book.title, book.author)),
  );
  const fresh = rows.filter((row) => !shelved.has(keyOf(row.title, row.author)));
  return {
    rows: fresh,
    already: rows.length - fresh.length,
    read: fresh.filter((row) => row.status === 'read').length,
    reading: fresh.filter((row) => row.status === 'reading').length,
    tbr: fresh.filter((row) => row.status === 'tbr').length,
    dnf: fresh.filter((row) => row.status === 'dnf').length,
    undated: fresh.filter((row) => row.status === 'read' && !row.finishedAt).length,
  };
}

// The book itself: the app's own copy when it carries it, else the edition
// found online by its ISBN (with its cover), else one made from the file.
async function bookFor(row: GoodreadsRow, byKey: Map<string, Book>): Promise<Book> {
  const own = byKey.get(keyOf(row.title, row.author));
  if (own) return own;
  if (row.isbn && validIsbn(row.isbn)) {
    try {
      const found = await findByIsbn(row.isbn);
      if (found) return { ...found, pages: row.pages ?? found.pages };
    } catch {
      // Made from the file below.
    }
  }
  return toBook({
    id: `goodreads-${row.goodreadsId}`,
    title: row.title,
    author: row.author,
    pages: row.pages,
    year: row.year,
    publisher: row.publisher,
    isbn: row.isbn,
    cover: null,
  });
}

// Looks every book up, a few at a time, then shelves them all at once.
// Returns how many were added.
export async function runImport(rows: GoodreadsRow[], onProgress: (done: number) => void): Promise<number> {
  const byKey = new Map(catalogue.map((book) => [keyOf(book.title, book.author), book]));
  const items: ImportItem[] = new Array(rows.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < rows.length) {
      const index = next++;
      const row = rows[index];
      const book = await bookFor(row, byKey);
      items[index] = { book, status: row.status, rating: row.rating, addedAt: row.addedAt, finishedAt: row.finishedAt };
      onProgress(++done);
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  // Two lines of the file can be the same edition.
  const seen = new Set<string>();
  return importBooks(items.filter((item) => item && !seen.has(item.book.id) && seen.add(item.book.id)));
}
