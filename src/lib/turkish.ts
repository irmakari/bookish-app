import { currentLanguage } from '@/i18n/language';

// Turkish suffixes follow the word's last vowel. Only what the app needs.

const BACK = 'aıou';
const ROUND = 'ouöü';

function lastVowel(word: string): string {
  const vowels = word.toLocaleLowerCase('tr-TR').match(/[aeıioöuü]/g);
  return vowels ? vowels[vowels.length - 1] : 'e';
}

// The possessive "of": Ece’nin, Mert’in, Can’ın, Oğuz’un.
export function genitive(name: string): string {
  const vowel = lastVowel(name);
  const narrow = BACK.includes(vowel) ? (ROUND.includes(vowel) ? 'u' : 'ı') : ROUND.includes(vowel) ? 'ü' : 'i';
  const endsInVowel = /[aeıioöuü]$/i.test(name);
  return `${name}’${endsInVowel ? 'n' : ''}${narrow}n`;
}

// Capitals the Turkish way: i → İ, ı → I. A style's textTransform cannot,
// on iOS it ignores the language and on the web it needs the page's lang.
// Names that are not Turkish keep their own capitals: Bookish, not Bookİsh.
const NOT_TURKISH: [RegExp, string][] = [[/BOOKİSH/g, 'BOOKISH'], [/LİBRİS/g, 'LIBRIS']];

// In English, plain capitals: i → I.
export function upperTr<T>(node: T): T {
  if (typeof node === 'string') {
    if (currentLanguage() !== 'tr') return node.toLocaleUpperCase('en') as T;
    return NOT_TURKISH.reduce((text, [from, to]) => text.replace(from, to), node.toLocaleUpperCase('tr-TR')) as T;
  }
  if (Array.isArray(node)) return node.map((child) => upperTr(child)) as T;
  return node;
}

// The locative ending for a word: Aralık’ta, Nisan’da, Eylül’de. After ç,
// f, h, k, p, s, ş, t the d hardens to t.
export function inWord(word: string): string {
  const hard = /[çfhkpsşt]$/i.test(word);
  return `${word}’${hard ? 't' : 'd'}${BACK.includes(lastVowel(word)) ? 'a' : 'e'}`;
}

// The locative ending for a year as it is read aloud: 2026'da, 2027'de,
// 2030'da, 2040'ta. Follows the last word spoken: "altı", "yedi", "otuz",
// "kırk"; after ç, f, h, k, p, s, ş, t the d hardens to t.
const ONES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
export function inYear(year: number): string {
  const word = year % 10 ? ONES[year % 10] : year % 100 ? TENS[Math.floor(year / 10) % 10] : year % 1000 ? 'yüz' : 'bin';
  const vowel = lastVowel(word);
  const hard = /[çfhkpsşt]$/.test(word);
  return `${year}’${hard ? 't' : 'd'}${BACK.includes(vowel) ? 'a' : 'e'}`;
}

// The dative ending for a number as it is read aloud: 120’ye, 40’a, 100’e,
// 3’e. Follows the last word spoken, with a buffer y after a vowel.
export function toNumber(value: number): string {
  const n = Math.abs(Math.round(value));
  const word =
    n === 0 ? 'sıfır' : n % 10 ? ONES[n % 10] : n % 100 ? TENS[Math.floor(n / 10) % 10] : n % 1000 ? 'yüz' : 'bin';
  const vowel = BACK.includes(lastVowel(word)) ? 'a' : 'e';
  return `${value}’${/[aeıioöuü]$/.test(word) ? 'y' : ''}${vowel}`;
}

// Folds Turkish letters and case for searching, so "cicek", "CICEK" and
// "çiçek" all find "Çiçek", and "INCE" typed on an English keyboard finds
// "İnce Memed".
export function fold(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ı/g, 'i');
}
