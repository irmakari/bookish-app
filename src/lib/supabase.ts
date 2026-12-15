import 'expo-sqlite/localStorage/install';

import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { showcaseOn } from '@/features/showcase/showcase';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabasePublishableKey) {
  throw new Error(
    'Missing Supabase configuration. Set EXPO_PUBLIC_SUPABASE_URL and ' +
      'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local, then restart the dev server.',
  );
}

// Where the session is kept on the phone. The name Supabase gives it by
// itself, said here so the app can read what is kept there too, without
// asking the server (see AuthProvider).
export const sessionKey = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;

// Only the publishable key is used here. Access to data is decided by Row
// Level Security on the server, never by anything in the client.
export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: localStorage,
    storageKey: sessionKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
  ...(showcaseOn() ? { global: { fetch: quietFetch } } : {}),
});

// In the showcase (development only) the phone's made-up copy is all there
// is: no request but the sign-in's own is answered, so nothing is read over
// it and nothing is written, and no live channel opens.
function quietFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  return url.includes('/auth/v1/') ? fetch(input, init) : new Promise<Response>(() => {});
}
if (showcaseOn()) {
  supabase.realtime.connect = () => {};
}

// Token refresh should only run while the app is in the foreground.
AppState.addEventListener('change', (state) => {
  if (state === 'active') {
    supabase.auth.startAutoRefresh();
  } else {
    supabase.auth.stopAutoRefresh();
  }
});
