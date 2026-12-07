import * as Linking from 'expo-linking';

import { currentLanguage } from '@/i18n/language';

// The website's support and legal pages (bookish-web), in the reader's
// language. App Store guideline 5.1.1(i) wants the privacy policy reachable
// from inside the app, not only from the store page.

const SITE = 'https://bookishapp.online';

const PAGES = {
  tr: { support: '/destek/', privacy: '/gizlilik-politikasi/', terms: '/kullanim-kosullari/' },
  en: { support: '/en/support/', privacy: '/en/privacy-policy/', terms: '/en/terms-of-use/' },
} as const;

export type LegalPage = keyof (typeof PAGES)['tr'];

export function legalUrl(page: LegalPage): string {
  return SITE + (currentLanguage() === 'tr' ? PAGES.tr : PAGES.en)[page];
}

// Opens the page in the browser.
export function openLegalPage(page: LegalPage) {
  void Linking.openURL(legalUrl(page));
}
