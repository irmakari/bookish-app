import type { Session } from '@supabase/supabase-js';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { forgetThisPhone } from '@/features/auth/forgetThisPhone';
import { leavesThisPhone } from '@/features/auth/localCopies';
import { parseStoredSession, sessionAfter } from '@/features/auth/storedSession';
import { sessionKey, supabase } from '@/lib/supabase';

type AuthState = {
  session: Session | null;
  // True until the stored session has been read on launch.
  loading: boolean;
};

function keptSession(): Session | null {
  try {
    return parseStoredSession(localStorage.getItem(sessionKey));
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthState>({ session: null, loading: true });

// A password reset signs the user in as soon as the emailed code checks out,
// before the new password is saved. While held, that session is kept from the
// app so the reset screen stays open until the password is in place.
let held = false;
let publishLatest: (() => void) | null = null;

export function holdSignIn() {
  held = true;
}

export function releaseSignIn() {
  held = false;
  publishLatest?.();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });

  useEffect(() => {
    // A reader the phone has kept is shown their shelf at once, from the
    // phone's copies. Supabase's own word comes after it has renewed the
    // session, which with no connection takes the better part of a minute
    // of trying, and the splash would stand there all that while.
    let latest: Session | null = keptSession();
    const publish = () => setState({ session: latest, loading: false });
    publishLatest = publish;
    if (latest) publish();

    // Fires once with the stored session, then on every sign-in and sign-out.
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // However the account left (signing out, offline too, or the server
      // ending the session), the phone forgets its copy of it. Supabase
      // drops the session here before it asks the server anything. Changes
      // not saved yet stay: from here, the server ending the session cannot
      // be told from the reader signing out, and only the second may lose
      // them (authApi.ts lets go of them after it).
      if (leavesThisPhone(event)) forgetThisPhone();
      latest = sessionAfter(event, session, keptSession());
      if (!held) publish();
    });
    return () => {
      publishLatest = null;
      data.subscription.unsubscribe();
    };
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}

export function useAuth() {
  return use(AuthContext);
}
