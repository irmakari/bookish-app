import 'expo-sqlite/localStorage/install';
import { useSyncExternalStore } from 'react';
import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

// Which language the app speaks, apart from the strings themselves, so that
// helpers the dictionaries use (lib/turkish) can ask without a cycle.

// The app's languages. Turkish was the only one, and stays the fallback.
export type Language = 'tr' | 'en';
export const languages: Language[] = ['tr', 'en'];

// Each name in its own language, so a reader who picked the wrong one can
// still find theirs.
export const languageName: Record<Language, string> = { tr: 'Türkçe', en: 'English' };

// The locale dates and numbers are written in. British English, so day
// comes before month and times are 24-hour, as in Turkish.
const locales: Record<Language, string> = { tr: 'tr-TR', en: 'en-GB' };

// Kept on the device, read before any screen draws. Only a choice the
// reader made is kept; until then the phone's language decides.
const KEY = 'bookish.language';

// The phone's languages from expo-localization, in the reader's order
// (with the per-app language from iOS Settings first). Only in builds made
// since it was added; older builds, which an update may still reach, have
// no such module, and importing it there would throw.
function phoneLanguages(): string[] | null {
  if (Platform.OS === 'web' || !requireOptionalNativeModule('ExpoLocalization')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getLocales } = require('expo-localization') as typeof import('expo-localization');
    return getLocales()
      .map((entry) => entry.languageCode?.toLowerCase() ?? '')
      .filter(Boolean);
  } catch {
    return null;
  }
}

// The first of the reader's languages the app speaks, as iOS itself picks
// (the app declares Turkish and English, Turkish first). Turkish when none.
function deviceLanguage(): Language {
  const listed = phoneLanguages();
  if (listed) return listed.find((code): code is Language => code === 'tr' || code === 'en') ?? 'tr';
  return engineLanguage();
}

// Without the module: the browser's list on the web, the JS engine's
// locale on the phone. Turkish unless it is English. A Turkish region
// counts as Turkish: a build that declares no languages of its own may be
// handed "en-TR" on a Turkish iPhone.
function engineLanguage(): Language {
  try {
    const tags =
      Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.languages?.length
        ? [...navigator.languages]
        : [Intl.DateTimeFormat().resolvedOptions().locale];
    for (const tag of tags) {
      const [base, region] = tag.toLowerCase().split(/[-_]/);
      if (base === 'tr' || region === 'tr') return 'tr';
      if (base === 'en') return 'en';
    }
  } catch {
    // No locale to read: Turkish.
  }
  return 'tr';
}

function savedLanguage(): Language | null {
  try {
    const saved = localStorage.getItem(KEY);
    return saved === 'tr' || saved === 'en' ? saved : null;
  } catch {
    return null;
  }
}

let current: Language = savedLanguage() ?? deviceLanguage();
const listeners = new Set<() => void>();

function markPage() {
  if (Platform.OS === 'web' && typeof document !== 'undefined') document.documentElement.lang = current;
}
markPage();

export function setLanguage(language: Language) {
  try {
    localStorage.setItem(KEY, language);
  } catch {
    // Not remembered, but still applies for this session.
  }
  if (language === current) return;
  current = language;
  markPage();
  listeners.forEach((listener) => listener());
}

export function currentLanguage(): Language {
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// For the root, which redraws every screen when the language changes.
export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, currentLanguage);
}

// The locale for toLocaleString and friends: 'tr-TR' or 'en-GB'.
export function locale(): string {
  return locales[current];
}
