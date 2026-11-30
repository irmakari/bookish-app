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
