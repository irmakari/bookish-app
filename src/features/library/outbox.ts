// Changes to the reader's books that have not reached their account yet,
// kept on the phone (`bookish.outbox.<their id>`) so they outlive a failed
// connection, a closed app and a restart. Each is a plain description of
// the write (its kind and what it needs), not the write itself, so it can
// be sent again later. Only signing out on purpose or deleting the account
// takes the list away (features/auth/localCopies.ts).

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

// Whether the phone kept it; if not, it is still sent while the app stays open.
export function writeOutbox(userId: string, ops: Op[], store: Store = localStorage): boolean {
  try {
    if (ops.length) store.setItem(outboxKey(userId), JSON.stringify(ops));
    else store.removeItem(outboxKey(userId));
    return true;
  } catch {
    return false;
  }
}

// Failures that say nothing about the write itself: the request never
// reached the server (no connection, a timeout), the server or the gateway
// in front of it was briefly unable to take it, or the sign-in had run out
// while the phone was offline. Such a write is kept and sent again. Anything
// else the server answered (a refusal, a suspension, bad data, an error of
// its own) is final, so one write cannot hold up the rest for good.
const UNREACHED = new Set(['FunctionsFetchError', 'FunctionsRelayError', 'StorageUnknownError', 'AuthRetryableFetchError', 'AbortError']);
// Expo's fetch starts its message with "fetch failed:" and goes on in the
// phone's language, so only that start can be relied on.
const NO_CONNECTION = /network request failed|failed to fetch|fetch failed|load failed|networkerror|fetcherror|aborterror|timed? ?out|appears to be offline|could not connect/i;

// Busy, overloaded or not answering in time: the gateway's own pages come
// with no code, so the status is what says so. 0 is no answer at all.
const BRIEFLY = new Set([0, 408, 429, 502, 503, 504]);
// PostgREST still loading the schema, or out of database connections.
const BRIEFLY_CODES = new Set(['PGRST002', 'PGRST003']);

// The HTTP status of the answer, wherever the client put it: PostgREST
// gives it beside the error (`status`), Storage on it as text
// (`statusCode`), Edge Functions on the response it keeps (`context`).
export function statusOf(error: object, status: number | undefined): number | undefined {
  if (typeof status === 'number') return status;
  const { statusCode, context } = error as { statusCode?: unknown; context?: { status?: unknown } };
  if (typeof statusCode === 'string' && /^\d+$/.test(statusCode)) return Number(statusCode);
  if (typeof statusCode === 'number') return statusCode;
  return typeof context?.status === 'number' ? context.status : undefined;
}

export function isRetryable(error: unknown, status?: number): boolean {
  if (!error || typeof error !== 'object') return false;
  const { name, message, code } = error as { name?: unknown; message?: unknown; code?: unknown };
  const text = typeof message === 'string' ? message : '';
  if (typeof name === 'string' && UNREACHED.has(name)) return true;
  const answered = statusOf(error, status);
  if (answered !== undefined && BRIEFLY.has(answered)) return true;
  if (typeof code === 'string' && BRIEFLY_CODES.has(code)) return true;
  if (code === 'PGRST301' || code === 'PGRST303' || /jwt expired/i.test(text)) return true;
  // The database and PostgREST always give a code; a request that never
  // got an answer has none.
  if (typeof code === 'string' && code !== '') return false;
  return NO_CONNECTION.test(text);
}

// What a write's answer does to the outbox. A write that never reached the
// server stays first, with everything behind it; any other answer, a
// refusal included, takes it off (a refused one is kept apart, unsaved.ts).
export function afterAnswer(ops: Op[], op: Op, error: unknown, status?: number): { ops: Op[]; waiting: boolean } {
  if (error && isRetryable(error, status)) return { ops, waiting: true };
  return { ops: ops[0] === op ? ops.slice(1) : ops, waiting: false };
}

// The library read from the account replaces the phone's copy only if no
// change was made while it was being read and none is still waiting to be
// sent; otherwise it is older than what the phone shows.
export const mayReplace = (askedBefore: number, askedNow: number, waiting: number) =>
  askedBefore === askedNow && waiting === 0;

// What the reader has been told: up to which write a failure was said, and
// whether they know their changes are waiting on the phone.
export type Told = { saidAt: number; waitingSaid: boolean };

// What to tell the reader about a write's answer. Waiting is said once
// until the outbox empties. A failure is said once for what was asked
// together, and is said even for writes they were told would wait: they
// were promised those would be saved. A quiet write is never said.
export function tellAnswer(
  op: Op,
  answer: { waiting: boolean; failed: boolean },
  told: Told,
  asked: number,
): { say: 'waiting' | 'failed' | null; told: Told } {
  if (op.quiet) return { say: null, told };
  if (answer.waiting) {
    return told.waitingSaid ? { say: null, told } : { say: 'waiting', told: { ...told, waitingSaid: true } };
  }
  if (!answer.failed || op.asked <= told.saidAt) return { say: null, told };
  return { say: 'failed', told: { ...told, saidAt: asked } };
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
