import type { Entry } from '@/features/library/libraryStore';
import { isAhead } from '@/features/spoiler/spoiler';

type ClubBookRef = { id: string; bookId: string; status: 'current' | 'done' };

// Whether a chat line or a page note from someone else in the club is
// further on than the reader, in the book it was written about: the club's
// book now, or one it has read before. The one spoiler rule applies to both;
// only a member without the current book on their shelf counts as on its
// first page. Finishing a book as a club does not mean everyone got to its
// end: a member still on page 60 keeps page 85 sealed.
export function clubLineAhead(
  line: { userId: string; page: number; clubBookId?: string },
  books: readonly (ClubBookRef | undefined)[],
  me: string | null,
  entries: Readonly<Record<string, Entry | undefined>>,
): boolean {
  if (line.userId === me) return false;
  const book = books.find((candidate) => candidate?.id === line.clubBookId);
  if (!book) return false;
  return isAhead(line.page, entries[book.bookId], {
    notShelved: book.status === 'current' ? 'start' : 'open',
  });
}
