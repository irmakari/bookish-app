import { libraryState, myBooks } from '@/features/library/libraryStore';

import { type Book, bookById, catalogue, discoverBooks, type Mood } from './books';
import { type Friend, friends } from './feed';

// Every suggestion says why, from a fixed template filled with the reader's
// own data. Book titles are followed by "kitabı" so no suffix ever has to be
// guessed onto a title.
export type Suggestion = { book: Book; reason: string };

const book = (id: string) => bookById(id) as Book;

export function forYou(): Suggestion[] {
  const out: Suggestion[] = [];
  const books = myBooks();
  const owned = libraryState().entries;
  for (const candidate of discoverBooks) {
    if (owned[candidate.id]) continue;
    const sameAuthor = books.filter((own) => own.author === candidate.author);
    const loved = sameAuthor.find((own) => (own.rating ?? 0) >= 4);
    const reading = sameAuthor.find((own) => own.status === 'reading');
    if (loved) {
      out.push({ book: candidate, reason: `Çünkü aynı yazarın ${loved.title} kitabına ${loved.rating} yıldız verdin` });
    } else if (reading) {
      out.push({ book: candidate, reason: `Şu an aynı yazarın ${reading.title} kitabını okuyorsun` });
    }
  }
  // Then books that share a mood with the reader's five-star reads.
  const fiveStars = books.filter((own) => own.rating === 5);
  for (const candidate of discoverBooks) {
    if (owned[candidate.id] || out.some((pick) => pick.book.id === candidate.id)) continue;
    if (candidate.id === 'yabanci') {
      const basis = fiveStars.find((own) => own.id === 'donusum') ?? book('donusum');
      out.push({ book: candidate, reason: `${basis.title} kitabını sevenler bunu da çok sevdi` });
    }
  }
  return out;
}

// Books moving up among the people the reader follows this week.
export const risingWithFriends: { book: Book; readers: Friend[] }[] = [
  { book: book('korluk'), readers: [friends.ece, friends.mert, friends.selin] },
  { book: book('ince-memed'), readers: [friends.can, friends.zeynep] },
  { book: book('mai-ve-siyah'), readers: [friends.selin, friends.ece] },
  { book: book('fareler-ve-insanlar'), readers: [friends.mert] },
  { book: book('bulbulu-oldurmek'), readers: [friends.zeynep] },
];

// What readers in the city are on this week, with how many.
export const cityThisWeek: { book: Book; readers: number; change: number }[] = [
  { book: book('kurk-mantolu-madonna'), readers: 1284, change: 0 },
  { book: book('kuyucakli-yusuf'), readers: 912, change: 3 },
  { book: book('yabanci'), readers: 770, change: 1 },
  { book: book('tutunamayanlar'), readers: 655, change: -2 },
  { book: book('kafamda-bir-tuhaflik'), readers: 498, change: 4 },
];

// A shelf put together by the editors.
export const classics: Book[] = [
  book('yaban'),
  book('mai-ve-siyah'),
  book('kasagi'),
  book('calikusu'),
  book('sinekli-bakkal'),
  book('kuyucakli-yusuf'),
];

export type MoodFilter = Mood | 'kisa';

export function byMood(mood: MoodFilter): Book[] {
  if (mood === 'kisa') return catalogue.filter((entry) => entry.pages < 200);
  return catalogue.filter((entry) => entry.moods?.includes(mood));
}

export function search(query: string): Book[] {
  const needle = query.trim().toLocaleLowerCase('tr-TR');
  if (!needle) return [];
  return catalogue.filter(
    (entry) =>
      entry.title.toLocaleLowerCase('tr-TR').includes(needle) ||
      entry.author.toLocaleLowerCase('tr-TR').includes(needle),
  );
}
