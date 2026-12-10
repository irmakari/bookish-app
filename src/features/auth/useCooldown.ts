import { useCallback, useEffect, useMemo, useState } from 'react';

import { afterSend, type CodeSends, secondsLeft } from './codeWait';

// What a code is for: confirming a new account, or resetting a password.
export type CodePurpose = 'signup' | 'reset';

// Kept on the device, so leaving the screen and coming back (or closing the
// app) does not start the wait over.
const keyFor = (purpose: CodePurpose, email: string) => `bookish.codeSends.${purpose}.${email.trim().toLowerCase()}`;

function read(key: string): CodeSends | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as CodeSends) : null;
  } catch {
    return null;
  }
}

// Notes that a code went to this address, so the next one waits.
export function noteCodeSent(purpose: CodePurpose, email: string): CodeSends {
  const key = keyFor(purpose, email);
  const next = afterSend(read(key), Date.now());
  try {
    localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Without storage the wait still holds while the screen is open.
  }
  return next;
}

// Seconds until another code may go to this address; 0 when it may now.
export function codeWaitLeft(purpose: CodePurpose, email: string): number {
  return secondsLeft(read(keyFor(purpose, email)), Date.now());
}

// The wait before "send again" works for this address, counted down.
export function useCodeCooldown(purpose: CodePurpose, email: string) {
  const key = keyFor(purpose, email);
  // What was stored when this address came up, unless a code went from here since.
  const stored = useMemo(() => read(key)?.until ?? 0, [key]);
  const [sentHere, setSentHere] = useState<{ key: string; until: number } | null>(null);
  const until = sentHere?.key === key ? sentHere.until : stored;
  const [now, setNow] = useState(() => Date.now());

  // One tick a second while a wait is left; the first tick also corrects a
  // clock read before this address came up.
  useEffect(() => {
    if (until <= now) return;
    const timer = setTimeout(() => setNow(Date.now()), 1000);
    return () => clearTimeout(timer);
  }, [until, now]);

  const start = useCallback(() => {
    const next = noteCodeSent(purpose, email);
    setNow(Date.now());
    setSentHere({ key: keyFor(purpose, email), until: next.until });
  }, [purpose, email]);

  return { left: Math.max(0, Math.ceil((until - now) / 1000)), start };
}
