import type { Challenge } from '@/features/challenges/challengeStore';
import type { Club } from '@/features/club/clubStore';

// What the reader and another reader are in together, for that reader's
// page: the clubs both are members of, then the challenges both are in
// that have not ended. Read from the reader's own clubs and challenges, so
// it never shows a club or challenge the reader is not in themselves.
export type Shared = { kind: 'club'; club: Club } | { kind: 'challenge'; challenge: Challenge };

export function sharedWith(
  other: string,
  reader: string | null,
  clubs: Club[],
  challenges: Challenge[],
  today: string,
): Shared[] {
  if (!reader || other === reader) return [];
  return [
    ...clubs
      .filter((club) => club.members.some((member) => member.userId === other))
      .map((club): Shared => ({ kind: 'club', club })),
    ...challenges
      .filter((challenge) => challenge.endsOn >= today && challenge.members.includes(other))
      .map((challenge): Shared => ({ kind: 'challenge', challenge })),
  ];
}

// Where a book stands on a reader's shelf.
export type ShelfStatus = 'reading' | 'read' | 'tbr' | 'dnf';
export type SharedBook = { bookId: string; mine: ShelfStatus; theirs: ShelfStatus };

const order: ShelfStatus[] = ['reading', 'read', 'tbr', 'dnf'];
const isStatus = (status: string): status is ShelfStatus => (order as string[]).includes(status);

// The books on both readers' shelves, with where each has got with them:
// first the ones both are reading, then both have read, and so on; after
// those, the ones they stand differently with. Puzzle books stay out: the
// hobby shelf is not about reading together. `theirs` is the other
// reader's shelf as far as the reader may see it, by book.
export function sharedBooks(
  mine: Record<string, { status: string; hobby?: boolean }>,
  theirs: Record<string, string>,
): SharedBook[] {
  const books: SharedBook[] = [];
  for (const [bookId, entry] of Object.entries(mine)) {
    const other = theirs[bookId];
    if (entry.hobby || !other || !isStatus(entry.status) || !isStatus(other)) continue;
    books.push({ bookId, mine: entry.status, theirs: other });
  }
  const rank = (book: SharedBook) =>
    (book.mine === book.theirs ? 0 : order.length * 2) + order.indexOf(book.mine) + order.indexOf(book.theirs);
  return books.sort((a, b) => rank(a) - rank(b));
}
