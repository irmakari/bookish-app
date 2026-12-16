// Changes to the reader's books that have not reached their account yet,
// kept on the phone (`bookish.outbox.<their id>`) so they outlive a failed
// connection, a closed app and a restart. Each is a plain description of
// the write (its kind and what it needs), not the write itself, so it can
// be sent again later. Signing out takes the list away with the rest of the
// account's copies (features/auth/localCopies.ts).

export type Op = {
  id: string;
  kind: string;
  args: unknown;
  // Not one the reader asked for, so not one to tell them about.
  quiet?: boolean;
  // When it was asked for, against the last time the reader was told
  // anything: a failure is said once for everything asked before it.
  asked: number;
};

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const outboxKey = (userId: string) => `bookish.outbox.${userId}`;

export function readOutbox(userId: string, store: Store = localStorage): Op[] {
  try {
    const saved = JSON.parse(store.getItem(outboxKey(userId)) ?? '[]') as unknown;
    if (!Array.isArray(saved)) return [];
    return saved.filter(
      (op): op is Op => !!op && typeof op === 'object' && typeof op.id === 'string' && typeof op.kind === 'string',
    );
  } catch {
    return [];
  }
}

export function writeOutbox(userId: string, ops: Op[], store: Store = localStorage) {
  try {
    if (ops.length) store.setItem(outboxKey(userId), JSON.stringify(ops));
    else store.removeItem(outboxKey(userId));
  } catch {
    // Still sent while the app stays open.
  }
}

// Failures that say nothing about the write itself: the request never
// reached the server (no connection, a timeout), or the sign-in had run out
// while the phone was offline. Such a write is kept and sent again. Anything
// else the server answered (a refusal, a suspension, bad data) is final.
const UNREACHED = new Set(['FunctionsFetchError', 'FunctionsRelayError', 'StorageUnknownError', 'AuthRetryableFetchError', 'AbortError']);
// Expo's fetch starts its message with "fetch failed:" and goes on in the
// phone's language, so only that start can be relied on.
const NO_CONNECTION = /network request failed|failed to fetch|fetch failed|load failed|networkerror|fetcherror|aborterror|timed? ?out|appears to be offline|could not connect/i;

export function isRetryable(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { name, message, code } = error as { name?: unknown; message?: unknown; code?: unknown };
  const text = typeof message === 'string' ? message : '';
  if (typeof name === 'string' && UNREACHED.has(name)) return true;
  if (code === 'PGRST301' || code === 'PGRST303' || /jwt expired/i.test(text)) return true;
  // The database and PostgREST always give a code; a request that never
  // got an answer has none.
  if (typeof code === 'string' && code !== '') return false;
  return NO_CONNECTION.test(text);
}

// Adds a write at the end. A write that only says what a book's entry now
// is replaces one for the same book still waiting at the end, as long as
// that one is not the first, which may be on its way.
export function enqueue(ops: Op[], op: Op, sameEntry: (a: Op, b: Op) => boolean): Op[] {
  const last = ops[ops.length - 1];
  if (ops.length > 1 && last && sameEntry(last, op)) {
    return [...ops.slice(0, -1), { ...op, quiet: last.quiet && op.quiet }];
  }
  return [...ops, op];
}
