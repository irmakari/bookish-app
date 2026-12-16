import { File as DiskFile } from 'expo-file-system';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { showToast } from '@/components/ui';
import { baseBook, type Book, type BookStatus, setBookResolver } from '@/data/books';
import { tellNoRoom } from '@/features/shelf/makeRoom';
import { catalogueWrites, unknownSearchIds } from '@/features/library/catalogue';
import { afterAnswer, enqueue, mayReplace, type Op, readOutbox, tellAnswer, writeOutbox } from '@/features/library/outbox';
import {
  type Freshness,
  freshness,
  PICTURE_GONE,
  picturesOf,
  readUnsaved,
  sendAgain,
  settleRefusal,
  type Unsaved,
  type Why,
  whyRefused,
  withoutUnsaved,
  writeUnsaved,
} from '@/features/library/unsaved';
import { track } from '@/lib/track';
import { addBooksToShelf, loadShelf, loadShelfIfMissing, shelveBook, unshelveBook } from '@/features/shelf/shelfStore';
import { daysBetween, todayIso, uuid } from '@/lib/dates';
import { isReadingMood, type ReadingMood } from '@/data/readingMoods';
import { everyRow } from '@/lib/everyRow';
import { shrinkPhoto } from '@/lib/shrinkPhoto';
import { isHobby, isPuzzleKind, type PuzzleDetails, type PuzzleKind } from '@/features/hobby/hobby';
import { flushPush } from '@/features/notifications/push';
import { suspendedOr } from '@/features/safety/suspension';
import { supabase } from '@/lib/supabase';
import { isDarkColor } from '@/theme';
import { t } from '@/i18n';

// Everything the reader has done with their books. Changes show at once
// and are written to the reader's account in the background, in order; on
// sign-in everything is read back from the account. A copy is kept on the
// phone so the shelf appears before the network answers.

// `shared`: friends who reach the page can read it. `legacy`: written before
// notes were private by default, and its writer has not yet said whether it
// stays shared (docs/rls-onerisi.md, 3.6).
export type Note = { id: string; page: number; text: string; createdAt: string; shared?: boolean; legacy?: boolean };
export type Quote = { id: string; page: number; text: string; createdAt: string; photoUri?: string };
// Where something sits in the book's journal: a page, its centre as a share
// of the page's width and height, a tilt in degrees and a size.
export type Placement = { page: number; x: number; y: number; rot: number; scale: number };
export type Paper = 'cream' | 'lined' | 'grid' | 'kraft';
export type StickerKind =
  | 'star'
  | 'heart'
  | 'cried'
  | 'coffee'
  | 'tape'
  | 'favourite'
  | 'smile'
  | 'leaf'
  | 'bookmark'
  | 'moon'
  | 'candle'
  | 'glasses'
  | 'flower'
  | 'cat'
  | 'spoiler'
  | 'reread';
export type Sticker = { id: string; kind: StickerKind; createdAt: string };
export type Photo = { id: string; uri: string; caption?: string; createdAt: string };

// `mood`: how the reading felt, when the reader said (data/readingMoods).
export type LoggedSession = { id?: string; date: string; bookId: string; pages: number; minutes: number; mood?: ReadingMood };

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
  // The reader's own photo of their copy's cover, shown instead of the
  // book's for them alone: a file on the phone until it is uploaded, then
  // its address (`coverPath` is where it is kept). `spine` is its colour.
  cover?: string;
  coverPath?: string;
  spine?: string;
  // The ribbon's colour, when the reader picked one.
  ribbon?: string;
  // A puzzle book on the hobby shelf (features/hobby): `page` is puzzles
  // solved, out of `puzzles`. Undefined on books that were never one.
  hobby?: boolean;
  puzzleKind?: PuzzleKind;
  puzzles?: number;
};

type State = {
  // Whose library this is, and whether it has been read from the account yet.
  userId: string | null;
  loaded: boolean;
  entries: Record<string, Entry>;
  // Books the reader added by hand, not in the bundled catalogue.
  custom: Record<string, Book>;
  sessions: LoggedSession[];
};

const empty: State = { userId: null, loaded: false, entries: {}, custom: {}, sessions: [] };
const cacheKey = (userId: string) => `bookish.library.${userId}`;

export function today(): string {
  return todayIso();
}

// Ids for rows made on the phone; the server keeps them as they are.
export function newId(_prefix?: string): string {
  return uuid();
}

let state: State = empty;
const listeners = new Set<() => void>();

function commit(next: State) {
  state = next;
  if (next.userId) {
    try {
      localStorage.setItem(cacheKey(next.userId), JSON.stringify(next));
    } catch {
      // Still applied for this session.
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Writes to the account, one after another so a book exists before a note
// about it does. Each waits in the outbox (outbox.ts), kept on the phone,
// until the server has answered it. With no connection it stays there, and
// so does everything after it, and all of it is sent once the server can be
// reached again: on the next write, on coming back to the app, or after a
// while. A write the server turns away is said and the next ones carry on.
//
// One thing the reader does is often several writes (a page and the reading
// it logs, a whole import), and is said once: a write is only said when it
// was asked for after the last time anything was. What the reader does next
// is said again, however soon. A `quiet` write is one they did not ask for,
// and is not said at all.
let queue: Promise<unknown> = Promise.resolve();
let asked = 0;
let saidAt = 0;
let pending: Op[] = [];
let pendingFor: string | null = null;
// Whether the reader has been told their changes wait on the phone, since
// the outbox was last empty.
let waitingSaid = false;
let retry: ReturnType<typeof setTimeout> | null = null;
const RETRY_AFTER_MS = 30_000;

// The writes the server turned away for good, of the account now signed in
// (unsaved.ts), kept until the reader sends them again or lets them go.
let unsaved: Unsaved[] = [];
const unsavedListeners = new Set<() => void>();

function setUnsaved(next: Unsaved[]) {
  unsaved = next;
  if (pendingFor) writeUnsaved(pendingFor, unsaved);
  unsavedListeners.forEach((listener) => listener());
}

// Takes a write the server turned away off the outbox once it is kept
// apart (unsaved.ts); whether it could be.
function keepApart(op: Op, why: Why): boolean {
  if (!pendingFor) return false;
  const settled = settleRefusal(pendingFor, pending, unsaved, op, why, new Date().toISOString());
  if (settled.parked) return false;
  pending = settled.ops;
  unsaved = settled.unsaved;
  unsavedListeners.forEach((listener) => listener());
  return true;
}

// A write the server turned away that the phone could not keep apart (its
// storage full or failing). It stays first in the outbox, so it is not lost,
// and holds back what comes after it, as the order requires. It is not sent
// again: each round only tries once more to keep it apart, and the reader is
// told once. A new start of the app sends it once more.
let parked: { op: Op; why: Why } | null = null;

// The outbox of the account now signed in, read from the phone.
function openOutbox(userId: string | null) {
  if (retry) clearTimeout(retry);
  retry = null;
  waitingSaid = false;
  pendingFor = userId;
  parked = null;
  pending = userId ? readOutbox(userId).map((op) => ({ ...op, asked: (asked += 1) })) : [];
  unsaved = userId ? readUnsaved(userId) : [];
  unsavedListeners.forEach((listener) => listener());
}

function keepOutbox() {
  if (pendingFor) writeOutbox(pendingFor, pending);
}

// A newer copy of a book's entry makes a copy still waiting at the end
// unnecessary.
const sameEntry = (a: Op, b: Op) =>
  a.kind === 'shelf' && b.kind === 'shelf' && (a.args as ShelfArgs).bookId === (b.args as ShelfArgs).bookId;

function write<K extends Kind>(kind: K, args: ArgsOf<K>, { quiet = false } = {}) {
  const userId = state.userId;
  if (!userId) return;
  if (pendingFor !== userId) openOutbox(userId);
  pending = enqueue(pending, { id: uuid(), kind, args, quiet, asked: (asked += 1) }, sameEntry);
  keepOutbox();
  void deliver();
}

// Sends what waits in the outbox, after any sending already under way.
// Something going wrong in one round ends that round only: the outbox stays
// as it was and the next round starts afresh.
function deliver(): Promise<unknown> {
  queue = queue.then(drain).catch((error: unknown) => console.warn('Outbox not sent', errorText(error)));
  return queue;
}

async function drain() {
  const userId = state.userId;
  while (userId && pendingFor === userId && pending.length) {
    const op = pending[0];
    // Not sent again: only kept apart, once the phone can.
    if (parked && parked.op === op) {
      if (!keepApart(op, parked.why)) return;
      parked = null;
      continue;
    }
    const run = runners[op.kind as Kind] as ((userId: string, args: unknown) => Result) | undefined;
    let error: unknown = run ? null : new Error(`No such write: ${op.kind}`);
    let status: number | undefined;
    if (run) {
      try {
        const result = await run(userId, op.args);
        if (result && result.error) {
          error = result.error;
          status = result.status;
        }
      } catch (thrown) {
        error = thrown;
      }
    }
    // Signed out meanwhile: the outbox went with the account.
    if (pendingFor !== userId || pending[0] !== op) return;
    const answered = afterAnswer(pending, op, error, status);
    const told = tellAnswer(op, { waiting: answered.waiting, failed: !!error }, { saidAt, waitingSaid }, asked);
    ({ saidAt, waitingSaid } = told.told);
    if (answered.waiting) {
      console.warn(`Not sent yet: ${op.kind}`, errorText(error));
      if (told.say === 'waiting') showToast(t().common.keptOnPhone);
      if (!retry) {
        retry = setTimeout(() => {
          retry = null;
          void deliver();
        }, RETRY_AFTER_MS);
      }
      return;
    }
    // Kept apart, and read back, before it leaves the outbox, so it is on the
    // phone at every moment. One sent again from there is taken off once it
    // is saved.
    const why = error ? whyRefused(error, status) : null;
    if (why && !op.quiet && !keepApart(op, why)) {
      parked = { op, why };
      console.warn(`Not saved, and not kept apart: ${op.kind}`, errorText(error));
      showToast(t().unsaved.notKept);
      return;
    }
    if (!error && unsaved.some((item) => item.op.id === op.id)) setUnsaved(withoutUnsaved(unsaved, op.id));
    if (!why || op.quiet) {
      pending = answered.ops;
      keepOutbox();
    }
    if (error) console.warn(`Not saved: ${op.kind}`, errorText(error));
    if (told.say === 'failed' && why) showToast(suspendedOr(error as { message?: string }, t().unsaved.toast[why]));
  }
  if (!pending.length) waitingSaid = false;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? error);
}

// Whether changes made here are still on their way to the account.
export function hasUnsentChanges(): boolean {
  return pending.length > 0;
}

// The changes the server turned away, of the reader signed in.
export function useUnsaved(): Unsaved[] {
  return useSyncExternalStore(subscribeUnsaved, () => unsaved);
}

function subscribeUnsaved(listener: () => void) {
  unsavedListeners.add(listener);
  return () => {
    unsavedListeners.delete(listener);
  };
}

export function hasUnsaved(): boolean {
  return unsaved.length > 0;
}

// Whether a kept change would undo what the phone shows now (unsaved.ts).
export function unsavedFreshness(item: Unsaved): Freshness {
  return freshness(item.op, state);
}

// Sends a change the server turned away once more, exactly as it was: the
// same write with the same ids, so it saves the same rows and no copy of
// them. Only when that leaves things as the phone shows them now, unless
// the reader said to send it `anyway`; otherwise it stays here and the
// answer says why. It waits in the outbox like any other until it is saved;
// turned away again, it comes back here. It leaves this list only once the
// outbox holding it is on the phone.
export function sendUnsavedAgain(opId: string, anyway = false): Freshness | 'sent' | 'not sent' {
  const userId = state.userId;
  const item = unsaved.find((kept) => kept.op.id === opId);
  if (!userId || pendingFor !== userId || !item) return 'not sent';
  const fresh = freshness(item.op, state);
  if (fresh !== 'same' && !anyway) return fresh;
  const next = [...pending, sendAgain(item, (asked += 1))];
  if (!writeOutbox(userId, next)) {
    showToast(t().unsaved.notQueued);
    return 'not sent';
  }
  pending = next;
  setUnsaved(withoutUnsaved(unsaved, opId));
  void deliver();
  return 'sent';
}

// The reader lets a change the server turned away go, for good.
export function letUnsavedGo(opId: string) {
  if (pendingFor) setUnsaved(withoutUnsaved(unsaved, opId));
}

// Whether a picture the change sends is gone from the phone: then sending
// it again cannot work, but what else it holds can still be read.
export function picturesMissing(item: Unsaved): boolean {
  return picturesOf(item.op).some((uri) => !!gone(uri));
}

// The days a puzzle book was worked on, kept beside the library because
// their rows hang off the book's entry (features/hobby).
export function savePuzzleDay(bookId: string, day: string, solved: number) {
  write('puzzle day', { bookId, day, solved });
}

function idleDays(entry: Entry): number {
  if (!entry.touchedAt) return 0;
  return Math.max(0, daysBetween(entry.touchedAt, todayIso()));
}

// A catalogue (or hand-added) book with the reader's own state laid on top.
// Hand-added books seen on other readers' shelves and posts.
const known: Record<string, Book> = {};

export function rememberBooks(books: Book[]) {
  for (const book of books) known[book.id] = book;
}

// Fetches the books among these ids that the app does not know yet.
export async function fetchUnknownBooks(ids: string[]) {
  const unknown = [...new Set(ids)].filter((id) => id && !baseBook(id) && !state.custom[id] && !known[id]);
  if (!unknown.length) return;
  const { data } = await supabase.from('books').select('*').in('id', unknown);
  rememberBooks((data ?? []).map(bookFromRow));
}

// A book with no cover whose ISBN turned up a cover on Open Library (seen on
// its page) keeps that cover in the catalogue, so every reader's shelf,
// club card and list shows it too, not only the book's page. Asked once per
// book per session; a book that already has a cover is left alone there.
const filling = new Set<string>();
export function fillFoundCover(id: string) {
  const book = state.custom[id] ?? known[id];
  if (!book || baseBook(id) || book.coverUri || !book.isbn || filling.has(id)) return;
  filling.add(id);
  (async () => {
    const { data, error } = await supabase.rpc('fill_book_cover', { book: id });
    if (error) throw error;
    let cover = data as string | null;
    if (!cover) {
      // Someone else filled it first, or the book does not qualify.
      const row = await supabase.from('books').select('cover_url').eq('id', id).maybeSingle();
      cover = (row.data?.cover_url as string | null) ?? null;
    }
    if (!cover) return;
    if (state.custom[id] && !state.custom[id].coverUri) {
      commit({ ...state, custom: { ...state.custom, [id]: { ...state.custom[id], coverUri: cover } } });
    } else if (known[id] && !known[id].coverUri) {
      known[id] = { ...known[id], coverUri: cover };
      commit({ ...state });
    }
  })().catch((error: Error) => {
    if (__DEV__) console.warn('Found cover not kept', error.message);
  });
}

function view(id: string, base: Book | undefined): Book | undefined {
  const book = base ?? state.custom[id] ?? known[id];
  if (!book) return undefined;
  const entry = state.entries[id];
  if (!entry) return { ...book, status: 'none', page: undefined, rating: undefined, idleDays: 0 };
  // The reader's own cover photo, and the spine colour they gave their copy
  // (or the one taken from that photo).
  const own = {
    ...(entry.cover ? { coverUri: entry.cover } : {}),
    ...(entry.spine ? { spine: entry.spine, ink: isDarkColor(entry.spine) ? '#F4EDE2' : '#2A1F1A' } : {}),
  };
  const hobby = isHobby(entry) ? { hobby: true, puzzles: entry.puzzles } : {};
  return { ...book, ...own, ...(entry.ribbon ? { ribbon: entry.ribbon } : {}), ...hobby, status: entry.status, page: entry.page, rating: entry.rating, idleDays: idleDays(entry) };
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

// The reader's entry for a book, outside a component.
export function entryOf(id: string): Entry | undefined {
  return state.entries[id];
}

// The last day the reader read this book since starting it this time, so a
// finish day is never put before reading that came after it. An earlier
// read's days, before the start, do not count.
export function lastReadingDay(id: string, current: State = state): string | undefined {
  const started = current.entries[id]?.startedAt?.slice(0, 10);
  let last: string | undefined;
  for (const session of current.sessions) {
    if (session.bookId !== id || (!session.pages && !session.minutes)) continue;
    const date = session.date.slice(0, 10);
    if (started && date < started) continue;
    if (!last || date > last) last = date;
  }
  return last;
}

// --- Rows ------------------------------------------------------------------

function entryRow(userId: string, bookId: string, entry: EntryFields) {
  return {
    user_id: userId,
    book_id: bookId,
    status: entry.status,
    page: entry.page,
    rating: entry.rating ?? null,
    paper: entry.paper ?? 'cream',
    added_at: entry.addedAt,
    started_at: entry.startedAt ?? null,
    finished_at: entry.finishedAt ?? null,
    touched_at: entry.touchedAt ?? null,
    // Only sent when there is one, so saving never depends on these columns.
    ...(entry.coverPath ? { cover_path: entry.coverPath } : {}),
    ...(entry.spine ? { cover_spine: entry.spine } : {}),
    ...(entry.ribbon ? { ribbon: entry.ribbon } : {}),
    // Only on books that are or were puzzle books, so ordinary saves never
    // depend on the hobby columns (docs/taslak/hobi_rafi.sql).
    ...(entry.hobby !== undefined
      ? { hobby: entry.hobby, puzzle_kind: entry.puzzleKind ?? null, puzzles: entry.puzzles ?? null }
      : {}),
  };
}

function bookRow(userId: string, book: Book, coverPath?: string | null) {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    pages: book.pages,
    format: book.format,
    spine: book.spine,
    ink: book.ink,
    spine_style: book.spineStyle,
    year: book.year || null,
    publisher: book.publisher,
    moods: book.moods ?? [],
    isbn: book.isbn ?? null,
    cover_path: coverPath ?? null,
    // A cover from Google Books or Open Library, kept as its address.
    cover_url: !coverPath && book.coverUri?.startsWith('https://') && !book.coverUri.includes('.supabase.co/') ? book.coverUri : null,
    // Only sent when there is one, so books without it never depend on the column.
    ...(book.description ? { description: book.description.slice(0, 2000) } : {}),
    created_by: userId,
  };
}

// Books found online (their ids start isbn-, gb- or ol-) go into the
// catalogue through the book-search function, which reads their title,
// author and pages again from the source; the app only says how the spine
// looks. Hand-added books and the built-in ones are written directly. See
// catalogue.ts for why a search book is never written directly.
// Search ids the catalogue is known to hold, so each is looked up once.
const inCatalogue = new Set<string>();

async function ensureBooks(
  userId: string,
  books: Book[],
): Promise<{ error: { message: string; name?: string } | null; status?: number }> {
  const unknown = unknownSearchIds(books, inCatalogue);
  for (let start = 0; start < unknown.length; start += 100) {
    const { data, error, status } = await supabase.from('books').select('id').in('id', unknown.slice(start, start + 100));
    if (error) return { error, status };
    (data ?? []).forEach((row: { id: string }) => inCatalogue.add(row.id));
  }
  const { viaSearch, direct } = catalogueWrites(books, inCatalogue);
  for (let start = 0; start < viaSearch.length; start += 40) {
    const batch = viaSearch.slice(start, start + 40);
    const { error } = await supabase.functions.invoke('book-search', {
      body: {
        save: batch.map((book) => ({
          id: book.id,
          title: book.title,
          author: book.author,
          pages: book.pages,
          year: book.year || undefined,
          publisher: book.publisher,
          isbn: book.isbn,
          cover: book.coverUri,
          description: book.description,
          spine: book.spine,
          ink: book.ink,
          spineStyle: book.spineStyle,
          format: book.format,
        })),
      },
    });
    // Tried again with the next write; the shelf keeps the book meanwhile.
    // The error's name says whether the function was reached (outbox.ts).
    if (error) {
      const status = (error as { context?: { status?: unknown } }).context?.status;
      return {
        error: { name: error.name, message: error.message || 'book-search failed' },
        status: typeof status === 'number' ? status : undefined,
      };
    }
    batch.forEach((book) => inCatalogue.add(book.id));
  }
  if (!direct.length) return { error: null };
  return supabase.from('books').upsert(direct.map((book) => bookRow(userId, book)), { onConflict: 'id', ignoreDuplicates: true });
}

// Puts a book a post is about in the catalogue, the same way the shelf does.
export function ensureInCatalogue(userId: string, book: Book) {
  return ensureBooks(userId, [book]);
}

// The catalogue lives on the server too; a book is put there the first
// time anyone shelves it. Someone else may have done so already.
function ensureBook(userId: string, book: Book) {
  return ensureBooks(userId, [book]);
}

// Puts a book in the server's catalogue now, for rows elsewhere (a club's
// book) that point at it. Waits for the shelf's own writes first.
export async function saveToCatalogue(book: Book) {
  const userId = state.userId;
  if (!userId) throw new Error('Not signed in');
  await queue;
  const { error } = await ensureBook(userId, book);
  if (error) throw new Error(error.message);
}

function saveEntry(bookId: string, options: { quiet?: boolean } = {}) {
  const entry = state.entries[bookId];
  const book = baseBook(bookId) ?? state.custom[bookId];
  if (!entry || !book) return;
  write('shelf', { bookId, entry: entryFields(entry), book }, options);
}

// What of an entry its row on the server holds; the journal's parts are
// rows of their own.
type EntryFields = Omit<Entry, 'notes' | 'quotes' | 'photos' | 'stickers' | 'placements'>;
function entryFields(entry: Entry): EntryFields {
  const { notes, quotes, photos, stickers, placements, ...fields } = entry;
  return fields;
}

// --- Files -----------------------------------------------------------------

// A picture still on this device: a file on the phone, or on the web a
// blob or data address that is gone once the page closes.
export const isLocal = (uri: string) =>
  ['file:', 'ph:', 'assets-library:', 'blob:', 'data:'].some((scheme) => uri.startsWith(scheme));

type Bucket = 'journal' | 'covers' | 'avatars' | 'planners';

// Copies a picture from the phone into a storage bucket under the reader's
// folder and returns where it went, made no larger than it needs to be.
export async function uploadPicture(bucket: Bucket, userId: string, name: string, uri: string) {
  return sendPicture(bucket, userId, name, await readPicture(uri));
}

// The picture as it is sent: made smaller, then read off the phone.
async function readPicture(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(await shrinkPhoto(uri));
  return response.arrayBuffer();
}

async function sendPicture(bucket: Bucket, userId: string, name: string, body: ArrayBuffer) {
  const path = `${userId}/${name}.jpg`;
  // Replacing a file needs read access to it as well, which only the private
  // journal bucket gives. Covers and avatars get a fresh name each time.
  const upsert = bucket === 'journal';
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType: 'image/jpeg', upsert });
  if (error) throw error;
  return path;
}

// A picture sent again after a failure: one that reached the bucket before
// the answer was lost counts as sent. Covers and avatars are never
// replaced (uploadPicture), so the second try is refused as a duplicate.
//
// A picture the phone cannot read is said as a refusal, so the outbox moves
// on. Reading it goes through fetch too, and fetch's failures would
// otherwise read as a lost connection and hold every write behind it.
async function uploadAgain(bucket: 'journal' | 'covers', userId: string, name: string, uri: string) {
  let body: ArrayBuffer;
  try {
    body = await readPicture(uri);
  } catch (error) {
    console.warn('Picture not readable', uri, errorText(error));
    throw Object.assign(new Error('Picture could not be read on the phone'), { name: PICTURE_GONE });
  }
  try {
    return await sendPicture(bucket, userId, name, body);
  } catch (error) {
    const { statusCode } = error as { statusCode?: string };
    if (statusCode === '409' || /already exists|duplicate/i.test(errorText(error))) return `${userId}/${name}.jpg`;
    throw error;
  }
}

// A picture the phone has cleared from its cache since it was chosen
// cannot be sent any more. Said as a refusal, so the outbox moves on.
function gone(uri: string): { error: { name: string; message: string } } | null {
  if (!uri.startsWith('file:')) return null;
  try {
    return new DiskFile(uri).exists ? null : { error: { name: PICTURE_GONE, message: `Picture no longer on the phone: ${uri}` } };
  } catch {
    return null;
  }
}

// --- Writes ----------------------------------------------------------------

// Each kind of write the outbox holds, and how it reaches the account. They
// are sent again after a lost connection, so each can run twice: rows are
// upserted, or inserted only when not there yet.
type Result = PromiseLike<{ error: { message: string } | null; status?: number } | void>;
type ShelfArgs = { bookId: string; entry: EntryFields; book: Book };

const runners = {
  shelf: async (userId: string, { bookId, entry, book }: ShelfArgs) => {
    const ensured = await ensureBook(userId, book);
    if (ensured.error) return ensured;
    return supabase.from('user_books').upsert(entryRow(userId, bookId, entry));
  },

  import: async (userId: string, { books, entries }: { books: Book[]; entries: EntryFields[] }) => {
    const ensured = await ensureBooks(userId, books);
    if (ensured.error) return ensured;
    return supabase.from('user_books').upsert(books.map((book, at) => entryRow(userId, book.id, entries[at])));
  },

  // Notes, quotes and the journal for this book go with it, and so do the
  // pictures: the journal's photos and the reader's own cover, which is in
  // a public bucket.
  'remove book': async (userId: string, { bookId, coverPath }: { bookId: string; coverPath: string | null }) => {
    const photos = await supabase.from('journal_photos').select('path').eq('user_id', userId).eq('book_id', bookId);
    if (photos.error) return photos;
    const journal = (photos.data ?? []).map((row) => row.path as string).filter(Boolean);
    for (const table of ['notes', 'quotes', 'journal_stickers', 'journal_photos', 'journal_placements'] as const) {
      const { error, status } = await supabase.from(table).delete().eq('user_id', userId).eq('book_id', bookId);
      if (error) return { error, status };
    }
    const removed = await supabase.from('user_books').delete().eq('user_id', userId).eq('book_id', bookId);
    if (removed.error) return removed;
    // A file that stays behind is no reason to tell the reader saving failed.
    if (journal.length) await supabase.storage.from('journal').remove(journal);
    if (coverPath) await supabase.storage.from('covers').remove([coverPath]);
    return removed;
  },

  note: async (
    userId: string,
    note: { bookId: string; noteId: string; page: number; text: string; shared: boolean; legacy: boolean },
  ) => {
    const result = await supabase.from('notes').upsert({
      id: note.noteId,
      user_id: userId,
      book_id: note.bookId,
      page: note.page,
      body: note.text,
      shared: note.shared,
      legacy: note.legacy,
    });
    // Friends with the book hear of a shared note.
    if (!result.error && note.shared) flushPush();
    return result;
  },

  'old notes': (userId: string, { share }: { share: boolean }) =>
    supabase
      .from('notes')
      .update(share ? { shared: true, legacy: false } : { legacy: false })
      .eq('user_id', userId)
      .eq('legacy', true),

  'delete note': (_userId: string, { noteId }: { noteId: string }) => supabase.from('notes').delete().eq('id', noteId),

  quote: async (
    userId: string,
    quote: { bookId: string; quoteId: string; page: number; text: string; photoUri: string | null },
  ) => {
    let photoPath: string | null = null;
    if (quote.photoUri) {
      if (isLocal(quote.photoUri)) {
        const missing = gone(quote.photoUri);
        if (missing) return missing;
        photoPath = await uploadAgain('journal', userId, `quote-${quote.quoteId}`, quote.photoUri);
      } else {
        photoPath = pathFromUrl(quote.photoUri);
      }
    }
    return supabase.from('quotes').upsert({
      id: quote.quoteId,
      user_id: userId,
      book_id: quote.bookId,
      page: quote.page,
      body: quote.text,
      photo_path: photoPath,
    });
  },

  'delete quote': (_userId: string, { quoteId }: { quoteId: string }) =>
    supabase.from('quotes').delete().eq('id', quoteId),

  placement: (userId: string, { bookId, itemId, placement }: { bookId: string; itemId: string; placement: Placement }) =>
    supabase.from('journal_placements').upsert({ user_id: userId, item_id: itemId, book_id: bookId, ...placement }),

  sticker: async (
    userId: string,
    { bookId, stickerId, kind, placement }: { bookId: string; stickerId: string; kind: StickerKind; placement: Placement },
  ) => {
    const { error, status } = await supabase
      .from('journal_stickers')
      .upsert({ id: stickerId, user_id: userId, book_id: bookId, kind }, { ignoreDuplicates: true });
    if (error) return { error, status };
    return supabase.from('journal_placements').upsert({ user_id: userId, item_id: stickerId, book_id: bookId, ...placement });
  },

  photo: async (
    userId: string,
    { bookId, photoId, uri, placement }: { bookId: string; photoId: string; uri: string; placement: Placement },
  ) => {
    const missing = gone(uri);
    if (missing) return missing;
    const path = await uploadAgain('journal', userId, photoId, uri);
    const { error, status } = await supabase
      .from('journal_photos')
      .upsert({ id: photoId, user_id: userId, book_id: bookId, path }, { ignoreDuplicates: true });
    if (error) return { error, status };
    return supabase.from('journal_placements').upsert({ user_id: userId, item_id: photoId, book_id: bookId, ...placement });
  },

  'remove from journal': async (_userId: string, { itemId }: { itemId: string }) => {
    for (const table of ['notes', 'quotes', 'journal_stickers', 'journal_photos'] as const) {
      const { error, status } = await supabase.from(table).delete().eq('id', itemId);
      if (error) return { error, status };
    }
    return supabase.from('journal_placements').delete().eq('item_id', itemId);
  },

  'own cover': async (userId: string, { bookId, uri, spine, name }: { bookId: string; uri: string; spine: string; name: string }) => {
    const missing = gone(uri);
    if (missing) return missing;
    const path = await uploadAgain('covers', userId, name, uri);
    const saved = await supabase
      .from('user_books')
      .update({ cover_path: path, cover_spine: spine })
      .eq('user_id', userId)
      .eq('book_id', bookId);
    if (saved.error) return saved;
    const cover = supabase.storage.from('covers').getPublicUrl(path).data.publicUrl;
    // Unless another photo was picked meanwhile.
    if (state.userId === userId && state.entries[bookId]?.cover === uri) {
      update(bookId, (entry) => ({ ...entry, cover, coverPath: path }), false);
    }
    return saved;
  },

  // A hand-added book's cover goes up first, then the book is saved with it.
  cover: async (userId: string, { book }: { book: Book }) => {
    const uri = book.coverUri as string;
    const missing = gone(uri);
    if (missing) return missing;
    const path = await uploadAgain('covers', userId, book.id, uri);
    const saved = await supabase.from('books').upsert(bookRow(userId, book, path), { onConflict: 'id' });
    if (saved.error) return saved;
    // From now on the cover is shown from the account, not from a
    // temporary file the phone may clear or the browser forgets.
    const coverUri = supabase.storage.from('covers').getPublicUrl(path).data.publicUrl;
    const current = state.custom[book.id];
    if (current && state.userId === userId) {
      commit({ ...state, custom: { ...state.custom, [book.id]: { ...current, coverUri } } });
    }
    return saved;
  },

  session: (userId: string, { session }: { session: LoggedSession & { id: string } }) =>
    supabase.from('reading_sessions').upsert(
      {
        id: session.id,
        user_id: userId,
        book_id: session.bookId,
        day: session.date,
        pages: session.pages,
        minutes: session.minutes,
        // Only sent when picked, so a reading without one never depends on the column.
        ...(session.mood ? { mood: session.mood } : {}),
      },
      { ignoreDuplicates: true },
    ),

  'room reading': (_userId: string, { sessionId, pages, mood }: { sessionId: string; pages: number; mood: ReadingMood | null }) =>
    supabase
      .from('reading_sessions')
      .update({ pages, ...(mood ? { mood } : {}) })
      .eq('id', sessionId),

  'puzzle day': (userId: string, { bookId, day, solved }: { bookId: string; day: string; solved: number }) =>
    supabase.from('puzzle_days').upsert({ user_id: userId, book_id: bookId, day, solved }),
} satisfies Record<string, (userId: string, args: never) => Result>;

type Kind = keyof typeof runners;
type ArgsOf<K extends Kind> = Parameters<(typeof runners)[K]>[1];

// --- Changes ---------------------------------------------------------------

function update(id: string, change: (entry: Entry) => Entry, sync = true) {
  const entry = state.entries[id];
  if (!entry) return;
  commit({ ...state, entries: { ...state.entries, [id]: change(entry) } });
  if (sync) saveEntry(id);
}

// Where the bookmark was in a book marked read while the app has been open,
// so taking the finish back returns to it rather than to the first page.
const finishedFrom: Record<string, number> = {};

// Puts a book on the shelf with a status, or changes the status of one
// already there. Moving to "read" fills the pages and dates the finish:
// the day the reader gave, `null` when they do not remember (the book then
// stays out of the yearly numbers), or else today.
export function setStatus(id: string, status: Entry['status'], options: { finishedAt?: string | null } = {}) {
  const book = baseBook(id) ?? state.custom[id] ?? known[id];
  if (!book) return;
  const now = todayIso();
  const existing = state.entries[id];
  const base: Entry = existing ?? { status, page: 0, notes: [], quotes: [], addedAt: now };
  const next: Entry = { ...base, status, touchedAt: now };
  if (status === 'reading' && !base.startedAt) next.startedAt = now;
  if (status === 'read') {
    // A finished puzzle book has every puzzle solved.
    next.page = isHobby(base) ? (base.puzzles ?? base.page) : book.pages;
    next.finishedAt = options.finishedAt !== undefined ? (options.finishedAt ?? undefined) : (base.finishedAt ?? now);
    // A start stamped later than the finish was only the day it was shelved.
    if (next.finishedAt && next.startedAt && next.startedAt > next.finishedAt) next.startedAt = undefined;
  } else {
    next.finishedAt = undefined;
    // Set aside for later, the bookmark stays where it was: the pages up to
    // it were counted when read, and are not counted again when the reader
    // goes on from there.
    if (base.status === 'read') {
      const page = finishedFrom[id];
      if (page !== undefined) {
        // Finished a moment ago and taken back: the bookmark goes back to
        // where it was, as no pages were counted for the finish.
        next.page = page;
      } else if (status !== 'dnf') {
        // Read again: a new reading from the first page, begun now.
        next.page = 0;
        next.startedAt = status === 'reading' ? now : undefined;
      }
      // Given up on long after it was marked read, where the reader stopped
      // is not known: the page stays for them to set, as going back to it
      // counts nothing again.
    }
  }
  delete finishedFrom[id];
  if (status === 'read' && base.status !== 'read') finishedFrom[id] = base.page;
  // A book found online is kept with the reader's own books from now on.
  const custom = baseBook(id) || state.custom[id] ? state.custom : { ...state.custom, [id]: book };
  commit({ ...state, custom, entries: { ...state.entries, [id]: next } });
  saveEntry(id);
  // A new book goes on the shelf, or into the box under it when the three
  // boards are full. A book already in the library stays where it is, on
  // the shelf or in the box. A puzzle book stands on the hobby shelf.
  if (!existing && !next.hobby && !shelveBook(id)) void tellNoRoom(id, book.title);
}

export function removeFromLibrary(id: string) {
  const coverPath = state.entries[id]?.coverPath;
  const entries = { ...state.entries };
  delete entries[id];
  // The days read stay: they are the reader's, whatever is on the shelf
  // now, so the candle, the calendar, the paintings and the stats keep them.
  commit({ ...state, entries });
  unshelveBook(id);
  // Notes, quotes and the journal for this book go with it, and so do the
  // pictures: the journal's photos and the reader's own cover, which is in
  // a public bucket.
  write('remove book', { bookId: id, coverPath: coverPath ?? null });
}

// Corrects the days a book was started and finished. `null` clears one.
// A start after the finish is not kept.
export function setDates(id: string, dates: { startedAt?: string | null; finishedAt?: string | null }) {
  update(id, (entry) => {
    const next = { ...entry, touchedAt: todayIso() };
    if (dates.startedAt !== undefined) next.startedAt = dates.startedAt ?? undefined;
    if (dates.finishedAt !== undefined && entry.status === 'read') next.finishedAt = dates.finishedAt ?? undefined;
    if (next.startedAt && next.finishedAt && next.startedAt > next.finishedAt) next.startedAt = undefined;
    return next;
  });
}

export function setRating(id: string, rating: number | undefined) {
  update(id, (entry) => ({ ...entry, rating }));
}

// Moves the bookmark. Reaching the last page does not finish the book on
// its own; the reader is asked, so a slip of the finger does not.
// Moving the bookmark on counts as reading done today, so the calendar and
// the stats see it. A reading session logs its own pages and says `log: false`.
export function setPage(id: string, page: number, options: { log?: boolean; mood?: ReadingMood } = {}) {
  const book = bookViewById(id);
  if (!book) return;
  const now = todayIso();
  // On a puzzle book the bookmark counts puzzles, and solving them is not
  // reading: nothing is logged (the hobby shelf keeps its own days).
  const clamped = Math.max(0, Math.min(book.hobby ? (book.puzzles ?? Infinity) : book.pages, Math.round(page)));
  const before = state.entries[id]?.page ?? 0;
  if (!book.hobby && options.log !== false && state.entries[id] && clamped > before) {
    logSession({ date: now, bookId: id, pages: clamped - before, minutes: 0, mood: options.mood });
  }
  update(id, (entry) => ({
    ...entry,
    page: clamped,
    status: entry.status === 'tbr' && clamped > 0 ? 'reading' : entry.status,
    startedAt: entry.startedAt ?? (clamped > 0 ? now : undefined),
    touchedAt: now,
  }));
}

// Puts a book on the hobby shelf as a puzzle book, or changes its details:
// its kind, how many puzzles it has and how many are solved. A book not yet
// on the shelf is added, being solved. All solved is finished; fewer again
// is being solved. Solved puzzles typed here are not given a day.
export function setHobby(id: string, details: PuzzleDetails) {
  if (!state.entries[id]) setStatus(id, 'reading');
  const now = todayIso();
  const solved = Math.max(0, Math.min(details.puzzles, Math.round(details.solved)));
  const done = solved >= details.puzzles;
  update(id, (entry) => {
    const begun = entry.status === 'read' || entry.status === 'dnf' || (entry.status === 'tbr' && solved > 0);
    const status: Entry['status'] = done ? 'read' : begun ? 'reading' : entry.status;
    return {
      ...entry,
      hobby: true,
      puzzleKind: details.kind,
      puzzles: details.puzzles,
      page: solved,
      status,
      startedAt: entry.startedAt ?? (status === 'reading' || done ? now : undefined),
      finishedAt: done ? (entry.status === 'read' && entry.finishedAt ? entry.finishedAt : now) : undefined,
      touchedAt: now,
    };
  });
  // Off the bookcase: the hobby shelf under it shows puzzle books.
  unshelveBook(id);
}

// Takes a puzzle book back to the reading shelf. Its puzzle count meant
// nothing as pages, so the bookmark goes back to the start, or to the end
// for a book marked read. Its kind and count are kept, should it go back.
export function unsetHobby(id: string) {
  const book = baseBook(id) ?? state.custom[id] ?? known[id];
  update(id, (entry) => ({
    ...entry,
    hobby: false,
    page: entry.status === 'read' && book ? book.pages : 0,
    touchedAt: todayIso(),
  }));
  if (book && !shelveBook(id)) void tellNoRoom(id, book.title);
}

// Opening a book is not something the reader saves: when it cannot be
// written down, they are not told.
export function touch(id: string) {
  const entry = state.entries[id];
  if (!entry || entry.touchedAt === todayIso()) return;
  update(id, (current) => ({ ...current, touchedAt: todayIso() }), false);
  saveEntry(id, { quiet: true });
}

// Returns the note's id, so a new one can be placed in the journal. A note
// is private unless `shared`. Changing whether an old note is shared answers
// the question its legacy mark asks; only editing its words does not.
export function saveNote(
  id: string,
  note: { id?: string; page: number; text: string; shared: boolean },
): string {
  const noteId = note.id ?? newId();
  const before = note.id ? state.entries[id]?.notes.find((n) => n.id === note.id) : undefined;
  const legacy = !!before?.legacy && !!before.shared === note.shared;
  update(
    id,
    (entry) => {
      if (note.id) {
        return {
          ...entry,
          notes: entry.notes.map((n) => (n.id === note.id ? { ...n, ...note, id: n.id, legacy } : n)),
        };
      }
      return { ...entry, notes: [...entry.notes, { ...note, id: noteId, createdAt: todayIso(), legacy: false }] };
    },
    false,
  );
  write('note', { bookId: id, noteId, page: note.page, text: note.text, shared: note.shared, legacy });
  return noteId;
}

// Every note still carrying the legacy mark, across the shelf.
export function legacyNotes(current: State = state): Note[] {
  return Object.values(current.entries).flatMap((entry) => entry.notes.filter((n) => n.legacy));
}

// The one answer for all old notes at once: keep sharing them with friends,
// or keep them private. Either way the question is not asked again.
export function settleLegacyNotes(share: boolean) {
  const entries: State['entries'] = {};
  for (const [id, entry] of Object.entries(state.entries)) {
    entries[id] = entry.notes.some((n) => n.legacy)
      ? { ...entry, notes: entry.notes.map((n) => (n.legacy ? { ...n, legacy: false, shared: share } : n)) }
      : entry;
  }
  commit({ ...state, entries });
  write('old notes', { share });
}

export function deleteNote(id: string, noteId: string) {
  update(id, (entry) => ({ ...entry, notes: entry.notes.filter((n) => n.id !== noteId) }), false);
  write('delete note', { noteId });
}

export function saveQuote(id: string, quote: Omit<Quote, 'id' | 'createdAt'> & { id?: string }): string {
  const quoteId = quote.id ?? newId();
  update(
    id,
    (entry) => {
      if (quote.id) {
        return { ...entry, quotes: entry.quotes.map((q) => (q.id === quote.id ? { ...q, ...quote, id: q.id } : q)) };
      }
      return { ...entry, quotes: [...entry.quotes, { ...quote, id: quoteId, createdAt: todayIso() }] };
    },
    false,
  );
  write('quote', { bookId: id, quoteId, page: quote.page, text: quote.text, photoUri: quote.photoUri ?? null });
  return quoteId;
}

export function deleteQuote(id: string, quoteId: string) {
  update(id, (entry) => ({ ...entry, quotes: entry.quotes.filter((q) => q.id !== quoteId) }), false);
  write('delete quote', { quoteId });
}

export function setPlacement(id: string, itemId: string, placement: Placement) {
  update(id, (entry) => ({ ...entry, placements: { ...entry.placements, [itemId]: placement } }), false);
  write('placement', { bookId: id, itemId, placement });
}

export function setPaper(id: string, paper: Paper) {
  update(id, (entry) => ({ ...entry, paper }));
}

export function addSticker(id: string, kind: StickerKind, placement: Placement): string {
  const stickerId = newId();
  update(
    id,
    (entry) => ({
      ...entry,
      stickers: [...(entry.stickers ?? []), { id: stickerId, kind, createdAt: todayIso() }],
      placements: { ...entry.placements, [stickerId]: placement },
    }),
    false,
  );
  write('sticker', { bookId: id, stickerId, kind, placement });
  return stickerId;
}

export function addPhoto(id: string, uri: string, placement: Placement): string {
  const photoId = newId();
  update(
    id,
    (entry) => ({
      ...entry,
      photos: [...(entry.photos ?? []), { id: photoId, uri, createdAt: todayIso() }],
      placements: { ...entry.placements, [photoId]: placement },
    }),
    false,
  );
  write('photo', { bookId: id, photoId, uri, placement });
  return photoId;
}

// Takes anything out of the journal: a note, quote, photo or sticker.
export function removeJournalItem(id: string, itemId: string) {
  update(
    id,
    (entry) => {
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
    },
    false,
  );
  write('remove from journal', { itemId });
}

// The colour of the ribbon in a book being read.
export function setRibbon(id: string, colour: string) {
  update(id, (entry) => ({ ...entry, ribbon: colour }));
}

// The colour the reader gives their copy's spine, for them alone.
export function setSpine(id: string, colour: string) {
  update(id, (entry) => ({ ...entry, spine: colour }));
}

// The spine colour the book came with, before the reader changed it.
export function originalSpine(id: string): string | undefined {
  return (baseBook(id) ?? state.custom[id] ?? known[id])?.spine;
}

// The reader's own photo of their copy's cover, for them alone. Shown at
// once; uploaded in the background and kept with their shelf entry.
export function setOwnCover(id: string, photo: { uri: string; spine: string }) {
  update(id, (entry) => ({ ...entry, cover: photo.uri, spine: photo.spine }), false);
  if (!isLocal(photo.uri)) return;
  // A fresh name each time, so no cached copy of the last one is shown.
  const name = `own-${id.replace(/[^\w-]/g, '_')}-${Date.now()}`;
  write('own cover', { bookId: id, uri: photo.uri, spine: photo.spine, name });
}

// A book the catalogue does not have, added by hand.
export function addCustomBook(book: Book, status: Entry['status'], options: { finishedAt?: string | null } = {}) {
  commit({ ...state, custom: { ...state.custom, [book.id]: book } });
  const userId = state.userId;
  if (userId && book.coverUri && isLocal(book.coverUri)) {
    // The cover goes up first, then the book is saved with it.
    write('cover', { book });
  }
  setStatus(book.id, status, options);
}

// A book brought in from another app, with what the reader had recorded.
export type ImportItem = { book: Book; status: Entry['status']; rating?: number; addedAt?: string; finishedAt?: string };

const CHUNK = 200;

// Puts many books on the shelf at once: one change on the phone, and the
// rows written in large batches rather than one book at a time. Books
// already on the shelf are left as they are. Returns how many were added.
export function importBooks(items: ImportItem[]): number {
  const now = todayIso();
  const entries = { ...state.entries };
  const custom = { ...state.custom };
  const added: Book[] = [];
  for (const { book, status, rating, addedAt, finishedAt } of items) {
    if (entries[book.id]) continue;
    entries[book.id] = {
      status,
      page: status === 'read' ? book.pages : 0,
      rating,
      notes: [],
      quotes: [],
      addedAt: addedAt && addedAt <= now ? addedAt : now,
      finishedAt: status === 'read' && finishedAt && finishedAt <= now ? finishedAt : undefined,
      // Just put on the shelf, so not dusty yet.
      touchedAt: now,
    };
    if (!baseBook(book.id)) custom[book.id] = book;
    added.push(book);
  }
  if (!added.length) return 0;
  commit({ ...state, entries, custom });
  const boxed = addBooksToShelf(added.map((book) => book.id));
  if (boxed) {
    showToast(t().box.importBoxed(boxed));
    track('shelf_full', { imported: boxed });
  }
  // In batches, so a large import waiting on the phone goes up a part at a
  // time and a part that went is not sent again.
  for (let start = 0; start < added.length; start += CHUNK) {
    const books = added.slice(start, start + CHUNK);
    write('import', { books, entries: books.map((book) => entryFields(entries[book.id])) });
  }
  return added.length;
}

export function logSession(session: LoggedSession) {
  const withId = { ...session, id: session.id ?? newId() };
  commit({ ...state, sessions: [...state.sessions, withId] });
  write('session', { session: withId });
}

// Time read in a club's reading room: the server wrote it when the reader
// got up, under the sitting's id; this shows it before the next reload.
export function noteRoomReading(session: LoggedSession & { id: string }) {
  commit({ ...state, sessions: [...state.sessions.filter((s) => s.id !== session.id), session] });
}

// What the reader said after getting up from the reading room: the pages
// and mood join the time already written, on the same record, so the day
// is not counted twice.
export function completeRoomReading(id: string, details: { pages: number; mood?: ReadingMood }) {
  commit({
    ...state,
    sessions: state.sessions.map((s) => (s.id === id ? { ...s, pages: details.pages, mood: details.mood ?? s.mood } : s)),
  });
  write('room reading', { sessionId: id, pages: details.pages, mood: details.mood ?? null });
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

// The reader's books that count as reading: all but the puzzle books.
export function readingBooks(): Book[] {
  return myBooks().filter((book) => !book.hobby);
}

// --- Loading ---------------------------------------------------------------

// The stored path of a picture shown from a signed or public URL.
function pathFromUrl(url: string): string | null {
  const match = url.match(/\/object\/(?:sign|public)\/[^/]+\/([^?]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function signed(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data } = await supabase.storage.from('journal').createSignedUrls(paths, 60 * 60 * 24 * 7);
  const out: Record<string, string> = {};
  data?.forEach((item) => {
    if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  });
  return out;
}

export function bookFromRow(row: Record<string, unknown>): Book {
  const cover = row.cover_path
    ? supabase.storage.from('covers').getPublicUrl(row.cover_path as string).data.publicUrl
    : ((row.cover_url as string | null) ?? undefined);
  return {
    id: row.id as string,
    title: row.title as string,
    author: row.author as string,
    pages: row.pages as number,
    format: row.format as Book['format'],
    spine: row.spine as string,
    ink: row.ink as string,
    spineStyle: row.spine_style as Book['spineStyle'],
    status: 'none',
    idleDays: 0,
    year: (row.year as number) ?? 0,
    publisher: (row.publisher as string) ?? '',
    moods: (row.moods as Book['moods']) ?? [],
    coverUri: cover,
    isbn: (row.isbn as string | null) ?? undefined,
    description: (row.description as string | null) ?? undefined,
  };
}

// Every row of one of the reader's own tables, past the server's page size
// (see lib/everyRow), ordered by a column unique to their rows.
function mine(table: string, userId: string, order: string) {
  return everyRow((from, to, count) =>
    supabase
      .from(table)
      .select('*', { count: count ? 'exact' : undefined })
      .eq('user_id', userId)
      .order(order)
      .range(from, to),
  );
}

async function fetchLibrary(userId: string): Promise<State> {
  const [entriesRes, notesRes, quotesRes, stickersRes, photosRes, placementsRes, sessionsRes] = await Promise.all([
    mine('user_books', userId, 'book_id'),
    mine('notes', userId, 'id'),
    mine('quotes', userId, 'id'),
    mine('journal_stickers', userId, 'id'),
    mine('journal_photos', userId, 'id'),
    mine('journal_placements', userId, 'item_id'),
    mine('reading_sessions', userId, 'id'),
  ]);
  const failed = [entriesRes, notesRes, quotesRes, stickersRes, photosRes, placementsRes, sessionsRes].find((r) => r.error);
  if (failed?.error) throw failed.error;

  const entries: Record<string, Entry> = {};
  for (const row of entriesRes.data ?? []) {
    entries[row.book_id] = {
      status: row.status,
      page: row.page,
      rating: row.rating ?? undefined,
      paper: row.paper,
      addedAt: row.added_at,
      startedAt: row.started_at ?? undefined,
      finishedAt: row.finished_at ?? undefined,
      touchedAt: row.touched_at ?? undefined,
      ribbon: row.ribbon ?? undefined,
      ...(row.cover_path
        ? {
            cover: supabase.storage.from('covers').getPublicUrl(row.cover_path).data.publicUrl,
            coverPath: row.cover_path,
          }
        : {}),
      spine: row.cover_spine ?? undefined,
      ...(row.hobby
        ? { hobby: true, puzzleKind: isPuzzleKind(row.puzzle_kind) ? row.puzzle_kind : undefined, puzzles: row.puzzles ?? undefined }
        : {}),
      notes: [],
      quotes: [],
      stickers: [],
      photos: [],
      placements: {},
    };
  }
  const at = (row: { book_id: string }) => entries[row.book_id];
  const urls = await signed([
    ...(photosRes.data ?? []).map((p) => p.path as string),
    ...(quotesRes.data ?? []).filter((q) => q.photo_path).map((q) => q.photo_path as string),
  ]);
  for (const row of notesRes.data ?? []) {
    at(row)?.notes.push({
      id: row.id,
      page: row.page,
      text: row.body,
      createdAt: (row.created_at as string).slice(0, 10),
      shared: row.shared === true,
      legacy: row.legacy === true,
    });
  }
  for (const row of quotesRes.data ?? []) {
    at(row)?.quotes.push({
      id: row.id,
      page: row.page,
      text: row.body,
      createdAt: (row.created_at as string).slice(0, 10),
      photoUri: row.photo_path ? urls[row.photo_path] : undefined,
    });
  }
  for (const row of stickersRes.data ?? []) {
    at(row)?.stickers?.push({ id: row.id, kind: row.kind, createdAt: (row.created_at as string).slice(0, 10) });
  }
  for (const row of photosRes.data ?? []) {
    const uri = urls[row.path];
    if (uri) at(row)?.photos?.push({ id: row.id, uri, caption: row.caption ?? undefined, createdAt: (row.created_at as string).slice(0, 10) });
  }
  for (const row of placementsRes.data ?? []) {
    const entry = at(row);
    if (entry) entry.placements = { ...entry.placements, [row.item_id]: { page: row.page, x: row.x, y: row.y, rot: row.rot, scale: row.scale } };
  }

  // Books the app does not carry, added by hand by this reader or another:
  // those on the shelf, and those taken off it whose reading days are kept.
  const unknown = [
    ...new Set([...Object.keys(entries), ...(sessionsRes.data ?? []).map((row) => row.book_id as string)]),
  ].filter((id) => !baseBook(id));
  const custom: Record<string, Book> = {};
  if (unknown.length) {
    // Failing here fails the whole load, so the device's copy stays: an
    // empty answer would take every one of these books off the shelf.
    const { data, error } = await supabase.from('books').select('*').in('id', unknown);
    if (error) throw error;
    for (const row of data ?? []) custom[row.id] = bookFromRow(row);
  }

  const sessions: LoggedSession[] = (sessionsRes.data ?? []).map((row) => ({
    id: row.id,
    date: row.day,
    bookId: row.book_id,
    pages: row.pages,
    minutes: row.minutes,
    mood: isReadingMood(row.mood) ? row.mood : undefined,
  }));

  return { userId, loaded: true, entries, custom, sessions };
}

// Puts the account's copy in place of the phone's, but only once every
// change made here has reached the account: until then the phone's copy is
// the newer one, and taking the account's would undo those changes. A
// change made while the account was being read is newer than what came
// back, so the account is read again. Whether the account's copy was taken.
async function readAccount(userId: string): Promise<boolean> {
  for (let tries = 0; tries < 3; tries += 1) {
    await deliver();
    if (state.userId !== userId || pending.length) return false;
    const before = asked;
    const fresh = await fetchLibrary(userId);
    if (state.userId !== userId) return false;
    if (mayReplace(before, asked, pending.length)) {
      commit(fresh);
      return true;
    }
  }
  return false;
}

// Read the account again when the app comes back to the front, so reading
// logged on another device (or the web) shows here and on the widgets. Not
// more than once a minute. Changes still on the phone are sent first.
const REFRESH_AFTER_MS = 60_000;
let lastFetch = 0;

async function refreshLibrary(userId: string) {
  if (Date.now() - lastFetch < REFRESH_AFTER_MS) {
    if (pending.length) void deliver();
    return;
  }
  lastFetch = Date.now();
  loadShelfIfMissing();
  try {
    // Not read: tried again the next time the app comes to the front.
    if (!(await readAccount(userId))) lastFetch = 0;
  } catch (error) {
    console.warn('Library not refreshed', (error as Error).message);
  }
}

// Swaps the library for the signed-in reader's: the phone's copy first,
// then the account's. Signed out, the library is empty.
export function useLibrarySync(userId: string | null) {
  useEffect(() => {
    if (!userId) return;
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') refreshLibrary(userId);
    });
    return () => subscription.remove();
  }, [userId]);

  useEffect(() => {
    if (pendingFor !== userId) openOutbox(userId);
    if (!userId) {
      commit(empty);
      return;
    }
    let current = true;
    try {
      const cached = localStorage.getItem(cacheKey(userId));
      commit(cached ? { ...(JSON.parse(cached) as State), userId, loaded: false } : { ...empty, userId });
    } catch {
      commit({ ...empty, userId });
    }
    loadShelf(userId);
    lastFetch = Date.now();
    readAccount(userId)
      .then((read) => {
        if (read || !current) return;
        // The phone's copy stays, with its changes still to send.
        commit({ ...state, loaded: true });
        lastFetch = 0;
      })
      .catch((error: Error) => {
        console.warn('Library not loaded', error.message);
        if (current) commit({ ...state, loaded: true });
      });
    return () => {
      current = false;
    };
  }, [userId]);
}
