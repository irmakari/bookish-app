import { useSyncExternalStore } from 'react';

// The hold on the round add button cannot be seen, so a small bubble over
// it says so until the button is first used or the bubble is tapped. Kept
// on the device, like the welcome story.
const KEY = 'bookish.quickAddHint';

function readSeen(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    // Storage out of reach: better no bubble than one that never leaves.
    return true;
  }
}

let seen: boolean | null = null;
const listeners = new Set<() => void>();

export function useQuickAddHint(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => !(seen ??= readSeen()),
  );
}

export function dismissQuickAddHint() {
  if (seen) return;
  seen = true;
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // It will simply show again next time.
  }
  listeners.forEach((listener) => listener());
}
