import { libraryState, myBooks } from '@/features/library/libraryStore';

import { type Book, bookById, catalogue, discoverBooks } from './books';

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
    // Only said when the reader really gave Dönüşüm five stars.
    const basis = candidate.id === 'yabanci' ? fiveStars.find((own) => own.id === 'donusum') : undefined;
    if (basis) out.push({ book: candidate, reason: `${basis.title} kitabını sevdiysen bunu da sevebilirsin` });
  }
  return out;
}

// A shelf put together by the editors.
export const classics: Book[] = [
  book('yaban'),
  book('mai-ve-siyah'),
  book('kasagi'),
  book('calikusu'),
  book('sinekli-bakkal'),
  book('kuyucakli-yusuf'),
];

export function search(query: string): Book[] {
  const needle = query.trim().toLocaleLowerCase('tr-TR');
  if (!needle) return [];
  return catalogue.filter(
    (entry) =>
      entry.title.toLocaleLowerCase('tr-TR').includes(needle) ||
      entry.author.toLocaleLowerCase('tr-TR').includes(needle),
  );
}
