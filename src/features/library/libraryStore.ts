import { useSyncExternalStore } from 'react';

import { baseBook, type Book, type BookStatus, books, setBookResolver } from '@/data/books';
import { hasBook, toggleBookEntry } from '@/features/shelf/shelfStore';

// Everything the reader has done with their books, kept on the device until
// there is an account to keep it with. One store, so a change made anywhere
// shows everywhere: the shelf, the book page, the profile and the calendar.

export type Note = { id: string; page: number; text: string; createdAt: string };
export type Quote = { id: string; page: number; text: string; createdAt: string; photoUri?: string };
// Where something sits in the book's journal: a page, its centre as a share
// of the page's width and height, a tilt in degrees and a size.
export type Placement = { page: number; x: number; y: number; rot: number; scale: number };
export type Paper = 'cream' | 'lined' | 'grid' | 'kraft';
export type StickerKind = 'star' | 'heart' | 'cried' | 'coffee' | 'tape' | 'favourite' | 'smile' | 'leaf';
export type Sticker = { id: string; kind: StickerKind; createdAt: string };
export type Photo = { id: string; uri: string; caption?: string; createdAt: string };

export type LoggedSession = { date: string; bookId: string; pages: number; minutes: number };

export type Entry = {
  status: Exclude<BookStatus, 'none'>;
  page: number;
  rating?: number;
  notes: Note[];
  quotes: Quote[];
  addedAt: string;
  startedAt?: string;
  finishedAt?: string;
  // Last time the book was opened in the app, for dust.
  touchedAt?: string;
  // The book's journal: its paper, what was stuck in it, and where things
  // were moved to. Anything not moved is laid out automatically.
  paper?: Paper;
  stickers?: Sticker[];
  photos?: Photo[];
  placements?: Record<string, Placement>;
};

type State = {
  entries: Record<string, Entry>;
  // Books the reader added by hand, not in the catalogue.
  custom: Record<string, Book>;
  sessions: LoggedSession[];
};

const KEY = 'bookish.library.v1';
const TODAY = '2026-11-29';

export function today(): string {
  return TODAY;
}

function daysAgo(days: number): string {
  const date = new Date(Date.UTC(2026, 10, 29));
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

let counter = 0;
export function newId(prefix: string): string {
  counter += 1;
  return `${prefix}-${Date.now().toString(36)}-${counter}`;
}

// Placeholder notes and quotes for the mock: written for the prototype, not
// real quotations from the books.
const seedNotes: Record<string, Note[]> = {
  'kurk-mantolu-madonna': [
    { id: 'n1', page: 42, text: 'Raif Efendi’nin sessizliği bana babamı hatırlattı.', createdAt: '2026-01-30' },
    { id: 'n2', page: 118, text: 'Berlin sahneleri bir film gibi; tekrar okumak istiyorum.', createdAt: '2026-02-05' },
  ],
  tutunamayanlar: [
    { id: 'n3', page: 87, text: 'Selim’in mektupları... Turgut’la birlikte ben de arıyorum onu.', createdAt: '2026-10-30' },
    { id: 'n4', page: 240, text: 'Olric’le konuşmalar kitabın en sevdiğim yerleri.', createdAt: '2026-11-18' },
  ],
};

const seedQuotes: Record<string, Quote[]> = {
  'kurk-mantolu-madonna': [
    {
      id: 'q1',
      page: 64,
      text: 'İnsan bazen, hiç tanımadığı birine, en yakınlarına söyleyemediklerini anlatır.',
      createdAt: '2026-02-01',
    },
  ],
  tutunamayanlar: [
    { id: 'q2', page: 221, text: 'Kimseye zararı dokunmayan, kendime göre bir dünyam var.', createdAt: '2026-11-10' },
  ],
};

// When the mock's books were started and finished, matching the reading log.
const seedDates: Record<string, { startedAt?: string; finishedAt?: string }> = {
  donusum: { startedAt: '2026-01-03', finishedAt: '2026-01-06' },
  'kucuk-prens': { startedAt: '2026-01-14', finishedAt: '2026-01-18' },
  'kurk-mantolu-madonna': { startedAt: '2026-01-27', finishedAt: '2026-02-09' },
  semaver: { startedAt: '2026-02-15', finishedAt: '2026-02-22' },
  'icimizdeki-seytan': { startedAt: '2026-02-26', finishedAt: '2026-03-14' },
  'beyaz-dis': { startedAt: '2026-03-18', finishedAt: '2026-04-04' },
  'yuzyillik-yalnizlik': { startedAt: '2026-04-08', finishedAt: '2026-05-10' },
  'puslu-kitalar-atlasi': { startedAt: '2026-05-14', finishedAt: '2026-06-01' },
  calikusu: { startedAt: '2026-06-04', finishedAt: '2026-07-12' },
  'masumiyet-muzesi': { startedAt: '2026-07-15', finishedAt: '2026-08-30' },
  'suc-ve-ceza': { startedAt: '2026-09-02', finishedAt: '2026-10-18' },
  tutunamayanlar: { startedAt: '2026-10-22' },
  'aylak-adam': { startedAt: '2026-11-02', finishedAt: '2026-11-08' },
  'anayurt-oteli': { startedAt: '2026-11-10', finishedAt: '2026-11-13' },
  'sinekli-bakkal': { startedAt: '2026-11-14', finishedAt: '2026-11-27' },
  huzur: { startedAt: '2026-11-20' },
  ask: { startedAt: '2025-12-20' },
};

function seed(): State {
  const entries: Record<string, Entry> = {};
  for (const book of books) {
    if (book.status === 'none') continue;
    entries[book.id] = {
      status: book.status,
      page: book.status === 'read' ? book.pages : (book.page ?? 0),
      rating: book.rating,
      notes: seedNotes[book.id] ?? [],
      quotes: seedQuotes[book.id] ?? [],
      addedAt: seedDates[book.id]?.startedAt ?? daysAgo(book.idleDays + 30),
      touchedAt: daysAgo(book.idleDays),
      ...seedDates[book.id],
    };
  }
  return { entries, custom: {}, sessions: [] };
}

function load(): State {
  try {
    const saved = localStorage.getItem(KEY);
    return saved ? (JSON.parse(saved) as State) : seed();
  } catch {
    return seed();
  }
}

let state: State = load();
const listeners = new Set<() => void>();

function commit(next: State) {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Still applied for this session.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function idleDays(entry: Entry): number {
  if (!entry.touchedAt) return 0;
  return Math.round((Date.parse(TODAY) - Date.parse(entry.touchedAt)) / 86400000);
}

// A catalogue (or hand-added) book with the reader's own state laid on top.
function view(id: string, base: Book | undefined): Book | undefined {
  const book = base ?? state.custom[id];
  if (!book) return undefined;
  const entry = state.entries[id];
  if (!entry) return { ...book, status: 'none', page: undefined, rating: undefined };
  return {
    ...book,
    status: entry.status,
    page: entry.page,
    rating: entry.rating,
    idleDays: idleDays(entry),
  };
}

setBookResolver(view);

// Re-renders the caller whenever anything in the library changes.
export function useLibrary(): State {
  return useSyncExternalStore(subscribe, () => state);
}

export function useEntry(id: string): Entry | undefined {
  return useLibrary().entries[id];
}

export function libraryState(): State {
  return state;
}

function update(id: string, change: (entry: Entry) => Entry) {
  const entry = state.entries[id];
  if (!entry) return;
  commit({ ...state, entries: { ...state.entries, [id]: change(entry) } });
}

// Puts a book on the shelf with a status, or changes the status of one
// already there. Moving to "read" fills the pages and dates the finish.
export function setStatus(id: string, status: Entry['status']) {
  const book = baseBook(id) ?? state.custom[id];
  if (!book) return;
  const existing = state.entries[id];
  const base: Entry = existing ?? { status, page: 0, notes: [], quotes: [], addedAt: TODAY };
  const next: Entry = { ...base, status, touchedAt: TODAY };
  if (status === 'reading' && !base.startedAt) next.startedAt = TODAY;
  if (status === 'read') {
    next.page = book.pages;
    next.finishedAt = base.finishedAt ?? TODAY;
  } else {
    next.finishedAt = undefined;
    if (status === 'tbr') next.page = 0;
  }
  commit({ ...state, entries: { ...state.entries, [id]: next } });
  if (!hasBook(id)) toggleBookEntry(id);
}

export function removeFromLibrary(id: string) {
  const entries = { ...state.entries };
  delete entries[id];
  commit({ ...state, entries });
  if (hasBook(id)) toggleBookEntry(id);
}

export function setRating(id: string, rating: number | undefined) {
  update(id, (entry) => ({ ...entry, rating }));
}

// Moves the bookmark. Reaching the last page does not finish the book on
// its own; the reader is asked, so a slip of the finger does not.
export function setPage(id: string, page: number) {
  const book = bookViewById(id);
  if (!book) return;
  const clamped = Math.max(0, Math.min(book.pages, Math.round(page)));
  update(id, (entry) => ({
    ...entry,
    page: clamped,
    status: entry.status === 'tbr' && clamped > 0 ? 'reading' : entry.status,
    startedAt: entry.startedAt ?? (clamped > 0 ? TODAY : undefined),
    touchedAt: TODAY,
  }));
}

export function touch(id: string) {
  if (!state.entries[id]) return;
  update(id, (entry) => ({ ...entry, touchedAt: TODAY }));
}

// Returns the note's id, so a new one can be placed in the journal.
export function saveNote(id: string, note: Omit<Note, 'id' | 'createdAt'> & { id?: string }): string {
  const noteId = note.id ?? newId('note');
  update(id, (entry) => {
    if (note.id) {
      return { ...entry, notes: entry.notes.map((n) => (n.id === note.id ? { ...n, ...note, id: n.id } : n)) };
    }
    return { ...entry, notes: [...entry.notes, { ...note, id: noteId, createdAt: TODAY }] };
  });
  return noteId;
}

export function deleteNote(id: string, noteId: string) {
  update(id, (entry) => ({ ...entry, notes: entry.notes.filter((n) => n.id !== noteId) }));
}

export function saveQuote(id: string, quote: Omit<Quote, 'id' | 'createdAt'> & { id?: string }): string {
  const quoteId = quote.id ?? newId('quote');
  update(id, (entry) => {
    if (quote.id) {
      return { ...entry, quotes: entry.quotes.map((q) => (q.id === quote.id ? { ...q, ...quote, id: q.id } : q)) };
    }
    return { ...entry, quotes: [...entry.quotes, { ...quote, id: quoteId, createdAt: TODAY }] };
  });
  return quoteId;
}

export function setPlacement(id: string, itemId: string, placement: Placement) {
  update(id, (entry) => ({ ...entry, placements: { ...entry.placements, [itemId]: placement } }));
}

export function setPaper(id: string, paper: Paper) {
  update(id, (entry) => ({ ...entry, paper }));
}

export function addSticker(id: string, kind: StickerKind, placement: Placement): string {
  const stickerId = newId('sticker');
  update(id, (entry) => ({
    ...entry,
    stickers: [...(entry.stickers ?? []), { id: stickerId, kind, createdAt: TODAY }],
    placements: { ...entry.placements, [stickerId]: placement },
  }));
  return stickerId;
}

export function addPhoto(id: string, uri: string, placement: Placement): string {
  const photoId = newId('photo');
  update(id, (entry) => ({
    ...entry,
    photos: [...(entry.photos ?? []), { id: photoId, uri, createdAt: TODAY }],
    placements: { ...entry.placements, [photoId]: placement },
  }));
  return photoId;
}

// Takes anything out of the journal: a note, quote, photo or sticker.
export function removeJournalItem(id: string, itemId: string) {
  update(id, (entry) => {
    const placements = { ...entry.placements };
    delete placements[itemId];
    return {
      ...entry,
      notes: entry.notes.filter((n) => n.id !== itemId),
      quotes: entry.quotes.filter((q) => q.id !== itemId),
      stickers: (entry.stickers ?? []).filter((s) => s.id !== itemId),
      photos: (entry.photos ?? []).filter((p) => p.id !== itemId),
      placements,
    };
  });
}

export function deleteQuote(id: string, quoteId: string) {
  update(id, (entry) => ({ ...entry, quotes: entry.quotes.filter((q) => q.id !== quoteId) }));
}

// A book the catalogue does not have, added by hand.
export function addCustomBook(book: Book, status: Entry['status']) {
  commit({ ...state, custom: { ...state.custom, [book.id]: book } });
  setStatus(book.id, status);
}

export function logSession(session: LoggedSession) {
  commit({ ...state, sessions: [...state.sessions, session] });
}

export function bookViewById(id: string): Book | undefined {
  return view(id, baseBook(id));
}

// Books on the reader's shelf, in the reader's own state.
export function myBooks(): Book[] {
  return Object.keys(state.entries)
    .map((id) => bookViewById(id))
    .filter((book): book is Book => !!book);
}

export function resetLibrary() {
  commit(seed());
}
