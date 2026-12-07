// A rating counts once the reader has finished with the book, read or set
// aside. Stars left on a book that went back on the shelf or into reading
// again are kept, but not counted, until it is finished once more.
export function countsAsRated(entry: { status: string; rating?: number | null }): boolean {
  return (entry.status === 'read' || entry.status === 'dnf') && !!entry.rating;
}
