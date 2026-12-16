import type { Entry, LoggedSession } from '@/features/library/libraryStore';
import { type Op, statusOf, writeOutbox } from '@/features/library/outbox';

// Changes the server turned away for good (outbox.ts), kept on the phone
// under the account they belong to (`bookish.unsaved.<their id>`) so what
// the reader wrote is not lost when the account is read again over it. The
// reader can send one again, as it was, or let it go (settings/unsaved.tsx);
// nothing else takes them away but signing out on purpose or deleting the
// account (features/auth/localCopies.ts).

// Why the server did not take it: an error of its own, a refusal of the
// write itself, or a picture the phone no longer has.
export type Why = 'server' | 'refused' | 'picture';

export type Unsaved = { op: Op; why: Why; at: string };

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const unsavedKey = (userId: string) => `bookish.unsaved.${userId}`;

// The name a failure carries when the picture a write sends is gone from
// the phone, or cannot be read there.
export const PICTURE_GONE = 'PictureGone';

const WHYS: Why[] = ['server', 'refused', 'picture'];

export function readUnsaved(userId: string, store: Store = localStorage): Unsaved[] {
  try {
    const saved = JSON.parse(store.getItem(unsavedKey(userId)) ?? '[]') as unknown;
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (item): item is Unsaved =>
        !!item &&
        typeof item === 'object' &&
        !!item.op &&
        typeof item.op.id === 'string' &&
        typeof item.op.kind === 'string' &&
        WHYS.includes(item.why),
    );
  } catch {
    return [];
  }
}

export function writeUnsaved(userId: string, list: Unsaved[], store: Store = localStorage): boolean {
  try {
    if (list.length) store.setItem(unsavedKey(userId), JSON.stringify(list));
    else store.removeItem(unsavedKey(userId));
    return true;
  } catch {
    return false;
  }
}

// Keeps a write that was turned away and reads it back from the phone: the
// list as now kept, or null when the phone could not keep it (its storage
// full or failing). Until it is kept here, the write must stay in the
// outbox, or it would be on the phone nowhere.
export function keepSafely(userId: string, list: Unsaved[], op: Op, why: Why, at: string, store: Store = localStorage): Unsaved[] | null {
  const next = keepUnsaved(list, op, why, at);
  if (!writeUnsaved(userId, next, store)) return null;
  return readUnsaved(userId, store).some((item) => item.op.id === op.id) ? next : null;
}

// What becomes of a write the server turned away: it leaves the outbox
// only once it is kept apart and reads back. If the phone cannot keep it,
// the outbox stays exactly as it was and the write is `parked` there, first,
// so it is still on the phone, and after a restart too.
export function settleRefusal(
  userId: string,
  ops: Op[],
  list: Unsaved[],
  op: Op,
  why: Why,
  at: string,
  store: Store = localStorage,
): { ops: Op[]; unsaved: Unsaved[]; parked: boolean } {
  const kept = keepSafely(userId, list, op, why, at, store);
  if (!kept) return { ops, unsaved: list, parked: true };
  const rest = ops[0] === op ? ops.slice(1) : ops;
  writeOutbox(userId, rest, store);
  return { ops: rest, unsaved: kept, parked: false };
}

// A refusal is the server answering about the write (4xx). Anything else
// that is final is an error on its side or one nobody could name; neither is
// the connection, which the outbox waits out.
export function whyRefused(error: unknown, status?: number): Why {
  if (!error || typeof error !== 'object') return 'server';
  if ((error as { name?: unknown }).name === PICTURE_GONE) return 'picture';
  const answered = statusOf(error, status);
  return answered !== undefined && answered >= 400 && answered < 500 ? 'refused' : 'server';
}

// Keeps a write that was turned away. One kept before under the same id
// (sent again and turned away again) is replaced, not kept twice.
export function keepUnsaved(list: Unsaved[], op: Op, why: Why, at: string): Unsaved[] {
  return [...list.filter((item) => item.op.id !== op.id), { op, why, at }];
}

export const withoutUnsaved = (list: Unsaved[], opId: string) => list.filter((item) => item.op.id !== opId);

// The write as it goes back to the outbox: the same id and the same
// contents, so the rows it saves are the very ones it would have saved.
export const sendAgain = (item: Unsaved, asked: number): Op => ({ ...item.op, quiet: false, asked });

// The words the reader wrote, when the write carries some: a note's or a
// quote's.
export function wordsOf(op: Op): string | null {
  if (op.kind !== 'note' && op.kind !== 'quote') return null;
  const text = (op.args as { text?: unknown } | null)?.text;
  return typeof text === 'string' && text.trim() ? text : null;
}

// The pictures on the phone a write sends, wherever in it they are.
export function picturesOf(op: Op): string[] {
  const found: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === 'string') {
      if (value.startsWith('file:')) found.push(value);
    } else if (Array.isArray(value)) {
      value.forEach(walk);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(walk);
    }
  };
  walk(op.args);
  return found;
}

// Whether sending a kept write again would leave things as the phone shows
// them now. `same`: what it writes is what the phone has (or it only adds a
// row of its own), so it is safe to send. `changed`: the phone has something
// else now, a later change of the reader's or the account's own copy, which
// sending it would undo. `unchecked`: no way to tell; treated like
// `changed`. Only `same` is sent without the reader saying so.
export type Freshness = 'same' | 'changed' | 'unchecked';

type Library = { entries: Record<string, Entry>; sessions: LoggedSession[] };

// What a book's entry says that a later change of the reader's would touch.
const ENTRY_FIELDS = ['status', 'page', 'rating', 'startedAt', 'finishedAt', 'paper', 'ribbon'] as const;

const sameEntry = (now: Entry | undefined, then: Partial<Entry> | undefined) =>
  !!now && !!then && ENTRY_FIELDS.every((field) => (now[field] ?? null) === (then[field] ?? null));

export function freshness(op: Op, { entries, sessions }: Library): Freshness {
  const args = (op.args ?? {}) as Record<string, unknown>;
  const all = Object.values(entries);
  switch (op.kind) {
    // Saved only when not there yet: it never writes over anything.
    case 'session':
      return 'same';
    case 'shelf':
      return sameEntry(entries[args.bookId as string], args.entry as Partial<Entry>) ? 'same' : 'changed';
    case 'import': {
      const books = (args.books ?? []) as { id: string }[];
      const kept = (args.entries ?? []) as Partial<Entry>[];
      return books.every((book, at) => sameEntry(entries[book.id], kept[at])) ? 'same' : 'changed';
    }
    case 'note': {
      const now = entries[args.bookId as string]?.notes.find((note) => note.id === args.noteId);
      return now && now.text === args.text && now.page === args.page && !!now.shared === !!args.shared ? 'same' : 'changed';
    }
    case 'quote': {
      const now = entries[args.bookId as string]?.quotes.find((quote) => quote.id === args.quoteId);
      return now && now.text === args.text && now.page === args.page ? 'same' : 'changed';
    }
    case 'room reading': {
      const now = sessions.find((session) => session.id === args.sessionId);
      return now && now.pages === args.pages && (now.mood ?? null) === (args.mood ?? null) ? 'same' : 'changed';
    }
    // Taking something away is safe only while it is not there again.
    case 'remove book':
      return entries[args.bookId as string] ? 'changed' : 'same';
    case 'delete note':
      return all.some((entry) => entry.notes.some((note) => note.id === args.noteId)) ? 'changed' : 'same';
    case 'delete quote':
      return all.some((entry) => entry.quotes.some((quote) => quote.id === args.quoteId)) ? 'changed' : 'same';
    default:
      return 'unchecked';
  }
}
