// How long to wait before another code can go to the same address. Each new
// code to it waits longer: one minute, then two, then five. After an hour
// with none, it starts again from one minute. This keeps a reader who taps
// "send again" from filling their own inbox (or someone else's), and the
// email allowance from running out. Auth itself also refuses a second email
// within a minute.

export const CODE_WAITS = [60, 120, 300];
const QUIET = 60 * 60 * 1000;

// Codes sent to one address for one purpose: how many in a row, when the
// last went, and until when the next one has to wait.
export type CodeSends = { count: number; last: number; until: number };

export function afterSend(previous: CodeSends | null, now: number): CodeSends {
  const count = previous && now - previous.last < QUIET ? previous.count + 1 : 1;
  const wait = CODE_WAITS[Math.min(count, CODE_WAITS.length) - 1];
  return { count, last: now, until: now + wait * 1000 };
}

export function secondsLeft(sends: CodeSends | null, now: number): number {
  return sends ? Math.max(0, Math.ceil((sends.until - now) / 1000)) : 0;
}
