// Keeps the coarsest words out of what readers share with each other: posts,
// comments, club chat and notes, post-its, profiles and club names. App Store
// guideline 1.2 asks apps with shared content for "a method for filtering
// objectionable material from being posted"; reporting and blocking cover the
// rest.
//
// Deliberately short and blunt: swear words and slurs in Turkish and English,
// nothing that is also an ordinary word or a book title. "dick" (Moby-Dick),
// "cock", "ass", "bastard", "got" and the like are left alone, and so is
// "sikke" (a coin): a stem only counts at the start of a word where no
// everyday word starts the same way.

// Whole words, after the clean-up below.
const WORDS = new Set([
  // Turkish
  'amk', 'aq', 'amq', 'mk', 'oç', 'piç', 'göt', 'sik', 'sikik', 'sikim', 'sikem', 'sikerim', 'sikeyim', 'sikiyim',
  'sikmek', 'sikiş', 'sikis', 'yarak', 'yarrak', 'ibne', 'puşt', 'pust', 'gavat', 'kahpe', 'kaltak', 'yavşak', 'yavsak',
  'sürtük', 'surtuk', 'pezevenk', 'orospu', 'orosbu', 'amcık', 'amcik', 'amına', 'amina', 'amını', 'amini',
  // English
  'fuck', 'fucker', 'fucking', 'fucked', 'shit', 'shitty', 'bitch', 'bitches', 'cunt', 'whore', 'slut', 'fag', 'faggot',
  'nigger', 'nigga', 'retard', 'motherfucker',
]);

// Stems that are never the start of an ordinary word, so any ending counts:
// orospuluk, siktir, amınakoyim, fuckin, motherfucking.
const STEMS = [
  'orospu', 'orosbu', 'siktir', 'siktiğ', 'siktig', 'sikeri', 'sikey', 'amcık', 'amcik', 'amına', 'amina', 'yarrak',
  'dalyarak', 'pezeven', 'götveren', 'gotveren', 'yavşak', 'yavsak', 'kaltak', 'kahpe', 'sürtük', 'surtuk', 'ibnelik',
  'fuck', 'motherfuck', 'nigger', 'nigga', 'faggot', 'shitt', 'bitchy', 'cunt', 'whore', 'slutt',
];

// Look-alike characters some people type to get round a filter.
const LOOK_ALIKE: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '@': 'a', $: 's', '!': 'i' };

// Words in lower case (Turkish rules), look-alikes swapped where a letter
// follows ("s1k", "@mk", but not the "!!" ending a sentence), letters repeated
// for emphasis ("siiiik") brought back to one, everything else a break.
export function wordsOf(text: string): string[] {
  return text
    .toLocaleLowerCase('tr')
    .replace(/[0134@$!](?=\p{L})/gu, (c) => LOOK_ALIKE[c] ?? c)
    .split(/[^\p{L}]+/u)
    .filter(Boolean)
    .map((word) => word.replace(/(\p{L})\1{2,}/gu, '$1'));
}

// Whether any of the texts holds a word that may not be shared.
export function hasBlockedWord(...texts: (string | null | undefined)[]): boolean {
  return texts.some((text) => !!text && wordsOf(text).some((word) => WORDS.has(word) || STEMS.some((stem) => word.startsWith(stem))));
}
