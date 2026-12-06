import type { Entry } from '@/features/library/libraryStore';
import { t } from '@/i18n';

// The one spoiler rule, for everything written at a page of a book: a club
// message, a post from someone's reading. It is further on than the reader
// when they have the book on their shelf, have not finished it, and are on
// an earlier page. Readers who do not have the book, or finished it, see
// everything: there is nothing for them to spoil. In a club, whose book
// everyone is reading, a member who has not shelved it yet counts as on its
// first page (`notShelved: 'start'`).
//
// Friends' notes in a book follow the same rule but are kept back by the
// database (locked_note_markers), so their words never reach the phone.
export function isAhead(
  page: number | undefined,
  entry: Entry | undefined,
  { notShelved = 'open' }: { notShelved?: 'open' | 'start' } = {},
): boolean {
  if (!page) return false;
  if (!entry) return notShelved === 'start';
  if (entry.status === 'read' || entry.status === 'dnf') return false;
  return page > entry.page;
}

// What a sealed item says before it is opened.
export const sealedLine = (page: number) => t().post.sealedLine(page);
