// Which books the app may put in the shared catalogue, and how.
//
// Books found online (their ids start isbn-, gb- or ol-) go in only through
// the book-search function, which reads their title, author and pages again
// from the source. The database refuses the app writing them itself, even as
// "insert if missing" (Postgres checks the insert rule before it looks for
// the existing row). So a search book the catalogue already holds needs
// nothing at all, and one it does not hold waits for book-search: there is
// no direct fallback. Hand-added and imported books are written directly.

export const fromSearch = (id: string) => /^(isbn|gb|ol)-/.test(id);

// `known`: ids the catalogue is known to hold.
export function catalogueWrites<T extends { id: string }>(
  books: T[],
  known: ReadonlySet<string>,
): { viaSearch: T[]; direct: T[] } {
  const seen = new Set<string>();
  const viaSearch: T[] = [];
  const direct: T[] = [];
  for (const book of books) {
    if (seen.has(book.id)) continue;
    seen.add(book.id);
    if (!fromSearch(book.id)) direct.push(book);
    else if (!known.has(book.id)) viaSearch.push(book);
  }
  return { viaSearch, direct };
}

// The search ids still to look up in the catalogue.
export function unknownSearchIds(books: { id: string }[], known: ReadonlySet<string>): string[] {
  return [...new Set(books.map((book) => book.id).filter((id) => fromSearch(id) && !known.has(id)))];
}
