import { libraryState, readingBooks } from '@/features/library/libraryStore';

import { type Book, bookById, catalogue, discoverBooks } from './books';
import { t } from '@/i18n';
import { fold } from '@/lib/turkish';

// Every suggestion says why, from a fixed template filled with the reader's
// own data. Book titles are followed by "kitabı" so no suffix ever has to be
// guessed onto a title.
export type Suggestion = { book: Book; reason: string };

const book = (id: string) => bookById(id) as Book;

export function forYou(): Suggestion[] {
  const out: Suggestion[] = [];
  // Suggestions follow what the reader reads, not their puzzle books.
  const books = readingBooks();
  const owned = libraryState().entries;
  for (const candidate of discoverBooks) {
    if (owned[candidate.id]) continue;
    const sameAuthor = books.filter((own) => own.author === candidate.author);
    const loved = sameAuthor.find((own) => (own.rating ?? 0) >= 4);
    const reading = sameAuthor.find((own) => own.status === 'reading');
    if (loved) {
      out.push({ book: candidate, reason: t().discover.becauseLoved(loved.title, loved.rating ?? 0) });
    } else if (reading) {
      out.push({ book: candidate, reason: t().discover.becauseReading(reading.title) });
    }
  }
  // Then books that share a mood with the reader's five-star reads.
  const fiveStars = books.filter((own) => own.rating === 5);
  for (const candidate of discoverBooks) {
    if (owned[candidate.id] || out.some((pick) => pick.book.id === candidate.id)) continue;
    // Only said when the reader really gave Dönüşüm five stars.
    const basis = candidate.id === 'yabanci' ? fiveStars.find((own) => own.id === 'donusum') : undefined;
    if (basis) out.push({ book: candidate, reason: t().discover.ifYouLiked(basis.title) });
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
  const needle = fold(query.trim());
  if (!needle) return [];
  return catalogue.filter((entry) => fold(entry.title).includes(needle) || fold(entry.author).includes(needle));
}
