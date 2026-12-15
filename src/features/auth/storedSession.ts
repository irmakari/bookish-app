import type { Session } from '@supabase/supabase-js';

// The session as the phone last kept it, from what is in its storage. Read
// without asking the server anything, so it is there with no connection too.
export function parseStoredSession(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const kept = JSON.parse(raw) as Partial<Session> | null;
    return kept && kept.refresh_token && kept.user?.id ? (kept as Session) : null;
  } catch {
    return null;
  }
}

// Who is signed in after an event from Supabase.
//
// At launch Supabase renews a session that has run out (they last an hour)
// before it hands it over. With no connection it cannot, and says there is
// no session, though it has kept it to try again later. The reader is still
// signed in then: the phone's own copy stands in until the renewed one
// comes. Had the server refused the session, Supabase would have removed it
// from the phone, and there would be nothing kept to fall back on.
export function sessionAfter(event: string, session: Session | null, kept: Session | null): Session | null {
  if (session) return session;
  return event === 'INITIAL_SESSION' ? kept : null;
}
