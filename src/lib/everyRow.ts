// The server gives at most a page of rows per request (1,000 by default,
// or less if the project is set lower), so a long-time reader's sessions,
// books or notes are read page by page until the count the server gave on
// the first page is reached. The query must be ordered by a column unique
// to the rows it reads, so no row is skipped or read twice between pages.

export const PAGE = 1000;

type Page<Row> = PromiseLike<{ data: Row[] | null; error: { message: string } | null; count?: number | null }>;

export type Rows<Row> = { data: Row[] | null; error: { message: string } | null };

// `page(from, to, count)` asks for rows `from` to `to` (inclusive), and for
// the exact total when `count` is true.
export async function everyRow<Row>(page: (from: number, to: number, count: boolean) => Page<Row>): Promise<Rows<Row>> {
  const rows: Row[] = [];
  let total: number | null = null;
  while (total === null || rows.length < total) {
    const { data, error, count } = await page(rows.length, rows.length + PAGE - 1, total === null);
    if (error) return { data: null, error };
    if (total === null) total = count ?? 0;
    // Rows taken away while reading: stop rather than ask forever.
    if (!data?.length) break;
    rows.push(...data);
  }
  return { data: rows, error: null };
}
