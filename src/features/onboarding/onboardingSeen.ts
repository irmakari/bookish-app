// Whether this device has already watched the welcome story. Kept on the
// device: it is a one-time hello, not something to sync between phones.
const KEY = 'bookish.onboarded';

export function hasSeenOnboarding(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    // Storage out of reach: better to skip the story than show it every time.
    return true;
  }
}

export function markOnboardingSeen() {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Nothing to do; it will simply show again next time.
  }
}
