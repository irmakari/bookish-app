import type { Book } from '@/data/books';
import { feed } from '@/data/feed';
import type { Entry, Paper, Placement, StickerKind } from '@/features/library/libraryStore';

// Everything a book's journal shows, as one list of things on pages.
export type JournalItem =
  | { id: string; kind: 'note'; text: string; page: number; createdAt: string; placement: Placement }
  | { id: string; kind: 'quote'; text: string; page: number; createdAt: string; placement: Placement }
  | { id: string; kind: 'photo'; uri: string; caption?: string; createdAt: string; placement: Placement }
  | { id: string; kind: 'sticker'; sticker: StickerKind; createdAt: string; placement: Placement }
  | { id: string; kind: 'postit'; text: string; from: string; createdAt: string; placement: Placement };

export type Journal = { paper: Paper; pages: JournalItem[][] };

// A page holds this many things before a new one is started.
export const PER_PAGE = 4;
// Pages are as tall as a book's cover is.
export const PAGE_RATIO = 1.5;

// Where things land on a page when nobody has moved them, a little askew.
const slots: Omit<Placement, 'page'>[] = [
  { x: 0.33, y: 0.22, rot: -4, scale: 1 },
  { x: 0.68, y: 0.43, rot: 3, scale: 1 },
  { x: 0.32, y: 0.66, rot: 2, scale: 1 },
  { x: 0.66, y: 0.85, rot: -3, scale: 1 },
];

type Unplaced = JournalItem extends infer T ? (T extends { placement: Placement } ? Omit<T, 'placement'> : never) : never;

export function buildJournal(book: Book, entry: Entry | undefined): Journal {
  if (!entry) return { paper: 'cream', pages: [[]] };
  const raw: Unplaced[] = [
    ...entry.notes.map((n) => ({ id: n.id, kind: 'note' as const, text: n.text, page: n.page, createdAt: n.createdAt })),
    ...entry.quotes.flatMap((q) => {
      const quote = { id: q.id, kind: 'quote' as const, text: q.text, page: q.page, createdAt: q.createdAt };
      // A quote's page photo goes in beside it, as a polaroid.
      return q.photoUri
        ? [quote, { id: `${q.id}-photo`, kind: 'photo' as const, uri: q.photoUri, caption: q.page ? `s. ${q.page}` : undefined, createdAt: q.createdAt }]
        : [quote];
    }),
    ...(entry.photos ?? []).map((p) => ({ id: p.id, kind: 'photo' as const, uri: p.uri, caption: p.caption, createdAt: p.createdAt })),
    ...(entry.stickers ?? []).map((s) => ({ id: s.id, kind: 'sticker' as const, sticker: s.kind, createdAt: s.createdAt })),
    ...feed
      .filter((item) => item.kind === 'postit' && item.book.id === book.id)
      .map((item) => ({
        id: item.id,
        kind: 'postit' as const,
        text: item.kind === 'postit' ? item.note : '',
        from: item.friend.name,
        createdAt: '2026-11-29',
      })),
  ];
  // Oldest first, and by page within a day, so the journal reads in order.
  raw.sort((a, b) => a.createdAt.localeCompare(b.createdAt) || pageOf(a) - pageOf(b));

  const placed: JournalItem[] = [];
  let auto = 0;
  const placements = entry.placements ?? {};
  // Pages already crowded by things placed by hand are skipped by the auto layout.
  const handCount = new Map<number, number>();
  Object.values(placements).forEach((p) => handCount.set(p.page, (handCount.get(p.page) ?? 0) + 1));

  for (const item of raw) {
    const own = placements[item.id];
    if (own) {
      placed.push({ ...item, placement: own } as JournalItem);
      continue;
    }
    let page = Math.floor(auto / PER_PAGE);
    while ((handCount.get(page) ?? 0) >= PER_PAGE) {
      page += 1;
      auto = page * PER_PAGE;
    }
    const slot = slots[auto % PER_PAGE];
    placed.push({ ...item, placement: { ...slot, page } } as JournalItem);
    auto += 1;
  }

  const count = Math.max(1, ...placed.map((item) => item.placement.page + 1));
  const pages: JournalItem[][] = Array.from({ length: count }, () => []);
  placed.forEach((item) => pages[item.placement.page].push(item));
  return { paper: entry.paper ?? 'cream', pages };
}

function pageOf(item: Unplaced): number {
  return 'page' in item ? item.page : 0;
}

// Where a new thing goes on the page being looked at: the next free slot,
// or the first spot on a fresh page when this one is full.
export function placementFor(journal: Journal, page: number): Placement {
  const here = journal.pages[page]?.length ?? 0;
  if (here < PER_PAGE) return { ...slots[here], page };
  const next = journal.pages.length;
  return { ...slots[0], page: next };
}

export const paperLabel: Record<Paper, string> = {
  cream: 'Krem',
  lined: 'Çizgili',
  grid: 'Kareli',
  kraft: 'Kraft',
};
