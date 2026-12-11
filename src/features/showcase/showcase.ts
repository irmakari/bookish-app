// A showcase for App Store screenshots, in development builds only: the app
// filled with made-up readers, a busy club and a full month of reading, with
// nothing read from or sent to the database meanwhile (lib/supabase). It is
// turned on and off at bookish://vitrin; a release build never sees it.
// Kept free of other imports, since lib/supabase reads it.

export const SHOWCASE_FLAG = 'bookish.showcase';

export function showcaseOn(): boolean {
  if (!__DEV__) return false;
  try {
    return localStorage.getItem(SHOWCASE_FLAG) === '1';
  } catch {
    return false;
  }
}
