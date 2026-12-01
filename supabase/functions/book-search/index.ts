// Searches for books by title, author or ISBN: Google Books first, Open
// Library when Google has nothing or is out of quota. Results come back in
// one shape so the app does not care where they came from. The Google key
// stays here, as the GOOGLE_BOOKS_KEY secret, never in the app.

type Found = {
  id: string;
  title: string;
  author: string;
  pages: number | null;
  year: number | null;
  publisher: string;
  isbn: string | null;
  cover: string | null;
  // The back-cover text, when the source has one.
  description: string;
  source: 'google' | 'openlibrary';
};

// The web app calls this from the browser, which asks first whether it may.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const clean = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

// Plain text only: some descriptions arrive with markup in them.
const plain = (value: unknown, max: number) =>
  clean(typeof value === 'string' ? value.replace(/<br\s*\/?>(\s*)/gi, '\n').replace(/<[^>]+>/g, '') : '', max);

function isbn13(ids: string[]): string | null {
  return ids.map((id) => id.replace(/[^0-9X]/gi, '')).find((id) => /^97[89]\d{10}$/.test(id)) ?? null;
}

async function google(query: string, key: string): Promise<Found[]> {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', query);
  url.searchParams.set('maxResults', '20');
  url.searchParams.set('printType', 'books');
  url.searchParams.set('country', 'TR');
  url.searchParams.set('key', key);
  const res = await fetch(url);
  if (!res.ok) throw new Error(`google ${res.status}`);
  const data = await res.json();
  return (data.items ?? []).map((item: any): Found => {
    const info = item.volumeInfo ?? {};
    const isbn = isbn13((info.industryIdentifiers ?? []).map((x: any) => String(x.identifier)));
    const thumb: string | undefined = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail;
    return {
      id: isbn ? `isbn-${isbn}` : `gb-${item.id}`,
      title: clean(info.title, 200),
      author: clean((info.authors ?? []).join(', '), 120),
      pages: info.pageCount > 0 ? info.pageCount : null,
      year: Number.parseInt(String(info.publishedDate ?? '').slice(0, 4)) || null,
      publisher: clean(info.publisher, 120),
      isbn,
      cover: thumb ? thumb.replace(/^http:/, 'https:').replace('&edge=curl', '') : null,
      description: plain(info.description, 2000),
      source: 'google',
    };
  });
}

async function openLibrary(query: { q?: string; isbn?: string }): Promise<Found[]> {
  const url = new URL('https://openlibrary.org/search.json');
  if (query.isbn) url.searchParams.set('isbn', query.isbn);
  else url.searchParams.set('q', query.q ?? '');
  url.searchParams.set('limit', '20');
  url.searchParams.set('fields', 'key,title,author_name,number_of_pages_median,first_publish_year,publisher,isbn,cover_i');
  const res = await fetch(url, { headers: { 'User-Agent': 'Bookish/1.0' } });
  if (!res.ok) throw new Error(`openlibrary ${res.status}`);
  const data = await res.json();
  return (data.docs ?? []).map((doc: any): Found => {
    const isbn = query.isbn ?? isbn13(doc.isbn ?? []);
    return {
      id: isbn ? `isbn-${isbn}` : `ol-${String(doc.key).split('/').pop()}`,
      title: clean(doc.title, 200),
      author: clean((doc.author_name ?? []).slice(0, 3).join(', '), 120),
      pages: doc.number_of_pages_median > 0 ? doc.number_of_pages_median : null,
      year: doc.first_publish_year ?? null,
      publisher: clean(doc.publisher?.[0], 120),
      isbn,
      cover: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg` : null,
      description: '',
      source: 'openlibrary',
    };
  });
}

// One entry per book: the same ISBN, or the same title by the same author,
// is shown once, keeping the entry with the most filled in.
function dedupe(list: Found[]): Found[] {
  const score = (b: Found) => (b.cover ? 4 : 0) + (b.pages ? 2 : 0) + (b.description ? 2 : 0) + (b.isbn ? 1 : 0);
  const seen = new Map<string, Found>();
  for (const book of list) {
    if (!book.title || !book.author) continue;
    const key = `${book.title}|${book.author}`.toLocaleLowerCase('tr-TR');
    const prev = seen.get(key);
    if (!prev || score(book) > score(prev)) seen.set(key, book);
  }
  // Google's order is kept, but bare entries (no cover, no page count) sink.
  const kept = [...seen.values()];
  return [...kept.filter((b) => b.cover || b.pages), ...kept.filter((b) => !b.cover && !b.pages)];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let body: { q?: string; isbn?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad body' }, 400);
  }
  const q = clean(body.q, 120);
  const isbn = clean(body.isbn, 13).replace(/\D/g, '');
  if (!q && !/^97[89]\d{10}$/.test(isbn)) return json({ error: 'q or isbn needed' }, 400);

  const key = Deno.env.get('GOOGLE_BOOKS_KEY');
  let results: Found[] = [];
  if (key) {
    try {
      results = await google(isbn ? `isbn:${isbn}` : q, key);
    } catch (error) {
      console.warn('Google Books failed', String(error));
    }
  }
  if (results.length === 0) {
    try {
      results = await openLibrary(isbn ? { isbn } : { q });
    } catch (error) {
      console.warn('Open Library failed', String(error));
      return json({ error: 'search failed' }, 502);
    }
  }
  return json({ results: dedupe(results) });
});
