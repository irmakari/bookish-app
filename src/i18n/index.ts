import { en } from './en';
import { currentLanguage } from './language';
import { tr, type Strings } from './tr';

export { currentLanguage, languageName, languages, locale, setLanguage, useLanguage, type Language } from './language';
export type { Strings };

const dictionaries = { tr, en };

// The strings in the current language. Screens are drawn again when the
// language changes (the root keys the tree on it), so reading this while
// drawing is enough; outside drawing, it is read at the moment of use.
export function t(): Strings {
  return dictionaries[currentLanguage()];
}

// A fixed lookup table or list (status names, month names) that reads the
// current language whenever it is read, so modules can keep exporting it
// and every `statusLabel[x]` or `monthNames.map(...)` stays as it was.
export function localized<R extends object>(pick: (strings: Strings) => R): R {
  const table = () => pick(t());
  // A list stays a list (Array.isArray, length), a table a table.
  const target = (Array.isArray(table()) ? [] : {}) as R;
  return new Proxy(target, {
    get: (_, key) => Reflect.get(table(), key),
    has: (_, key) => Reflect.has(table(), key),
    ownKeys: () => Reflect.ownKeys(table()),
    getOwnPropertyDescriptor: (_, key) => Reflect.getOwnPropertyDescriptor(table(), key),
  });
}

