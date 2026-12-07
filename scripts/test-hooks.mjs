// Lets `node --test` run the app's plain TypeScript helpers as they are:
// Node strips the types itself; this resolves the `@/` paths the app uses
// and stands in for modules that need the phone (the app's language).
import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const src = path.resolve(import.meta.dirname, '..', 'src');

const stubs = {
  '@/i18n/language': "export const currentLanguage = () => 'tr';",
  // The strings in Turkish, without the language picker behind them.
  '@/i18n': [
    `import { tr } from '${pathToFileURL(path.join(src, 'i18n', 'tr.ts')).href}';`,
    'export const t = () => tr;',
    "export const locale = () => 'tr-TR';",
    "export const currentLanguage = () => 'tr';",
  ].join('\n'),
};

registerHooks({
  resolve(specifier, context, next) {
    if (specifier in stubs) {
      return { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true };
    }
    if (specifier.startsWith('@/')) {
      const base = path.join(src, specifier.slice(2));
      for (const ending of ['.ts', '.tsx', '/index.ts']) {
        if (existsSync(base + ending)) return { url: pathToFileURL(base + ending).href, shortCircuit: true };
      }
    }
    return next(specifier, context);
  },
});
