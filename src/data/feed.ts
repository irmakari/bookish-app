import type { Book } from './books';
import type { Planner } from './planner';

// Another reader, as they appear on posts, comments and lists.
export type Friend = { id: string; name: string; handle: string; avatarUri?: string };

// A note a friend left at a page of a book. It stays shut until the reader
// reaches that page, so nothing is spoiled.
export type PageNote = { id: string; friend: Friend; bookId: string; page: number; text: string; when: string };

// Posts carry `edited` once their writer has changed them after sharing.
export type FeedItem =
  | { kind: 'finished'; id: string; friend: Friend; book: Book; rating: number; review: string; when: string; likes: number; comments: number; edited?: boolean }
  | { kind: 'quote'; id: string; friend: Friend; book: Book; page: number; quote: string; when: string; likes: number; comments: number; edited?: boolean }
  | { kind: 'shelf'; id: string; friend: Friend; books: Book[]; when: string; likes: number; comments: number; edited?: boolean }
  | { kind: 'postit'; id: string; friend: Friend; book: Book; note: string; when: string }
  | { kind: 'started'; id: string; friend: Friend; book: Book; when: string; likes: number; comments: number; edited?: boolean }
  | { kind: 'update'; id: string; friend: Friend; book: Book; page: number; text: string; when: string; likes: number; comments: number; edited?: boolean }
  // A planner's intro page its owner chose to share.
  | { kind: 'planner'; id: string; friend: Friend; planner: Planner; when: string; likes: number; comments: number; edited?: boolean };

// `edited`: changed by its writer after it was first shared.
export type Comment = { id: string; friend: Friend; text: string; when: string; edited?: boolean };
