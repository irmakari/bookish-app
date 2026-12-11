import { DevSettings } from 'react-native';

import { SHOWCASE_FLAG } from './showcase';
import { showcaseCopies } from './showcaseData';

// Turning the showcase on puts the reader's own copies aside and lays the
// made-up ones in their place; turning it off puts them back. Either way the
// app starts again, so every store and the database client read it afresh.

const BACKUP = 'bookish.showcaseBackup.';
// Marks a copy that was not there before the showcase.
const NONE = '\u0000none';

function readProfile(userId: string): object | null {
  try {
    const text = localStorage.getItem(`bookish.profile.${userId}`);
    return text ? (JSON.parse(text) as object) : null;
  } catch {
    return null;
  }
}

export function startShowcase(userId: string) {
  const copies = showcaseCopies(userId, readProfile(userId));
  Object.entries(copies).forEach(([key, value]) => {
    // A second start keeps the first backup, the reader's own.
    if (localStorage.getItem(BACKUP + key) === null) {
      localStorage.setItem(BACKUP + key, localStorage.getItem(key) ?? NONE);
    }
    localStorage.setItem(key, value);
  });
  localStorage.setItem(SHOWCASE_FLAG, '1');
  DevSettings.reload();
}

export function stopShowcase(userId: string) {
  Object.keys(showcaseCopies(userId, null)).forEach((key) => {
    const kept = localStorage.getItem(BACKUP + key);
    if (kept === null || kept === NONE) localStorage.removeItem(key);
    else localStorage.setItem(key, kept);
    localStorage.removeItem(BACKUP + key);
  });
  localStorage.removeItem(SHOWCASE_FLAG);
  DevSettings.reload();
}
