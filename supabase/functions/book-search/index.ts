// Searches for books by title, author or ISBN: Google Books first, Open
// Library when Google has nothing or is out of quota. Results come back in
// one shape so the app does not care where they came from. Editions in the
// reader's language come first ({ lang: 'tr' | 'en' }, Turkish when not
// sent), then English ones, then the rest: no edition is left out. The
// Google key stays here, as the GOOGLE_BOOKS_KEY secret, never in the app.
//
// It also puts found books in the shared catalogue ({ save: [...] }): the
// title, author, page count and the rest are read again from the source by
// their id, so nobody can shelve a real book under a wrong title for
// everyone. Only how the spine looks comes from the app. A book the source no
// longer knows (an ISBN from an import, say) is taken as the app sends it.
// Written with the service role; the caller is known from their sign-in.

import { createClient } from 'npm:@supabase/supabase-js@2';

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
  // Languages the edition is in, as two-letter codes; empty when unknown.
  // Used for the order only, not sent to the app.
  languages?: string[];
};

type Lang = 'tr' | 'en';

// Open Library writes languages with three letters.
const twoLetters: Record<string, string> = { tur: 'tr', eng: 'en' };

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

// Turkish letters and case aside, as the app's search compares: "Hayvan
// Ciftligi" and "Hayvan Çiftliği" are the same words.
const fold = (text: string) =>
  text.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').trim().replace(/\s+/g, ' ');

// Sources often drop the letters only Turkish has. Of two spellings of the
// same words, the one with more of them is kept; different words never
// replace each other.
const turkishLetters = (text: string) => (text.match(/[çğıöşüÇĞİÖŞÜ]/g) ?? []).length;
const betterSpelling = (kept: string, other: string) =>
  other && fold(kept) === fold(other) && turkishLetters(other) > turkishLetters(kept) ? other : kept;

function isbn13(ids: string[]): string | null {
  return ids.map((id) => id.replace(/[^0-9X]/gi, '')).find((id) => /^97[89]\d{10}$/.test(id)) ?? null;
}

async function google(query: string, key: string): Promise<Found[]> {
  const url = new URL('https://www.googleapis.com/books/v1/volumes');
  url.searchParams.set('q', query);
  // The most Google gives in one call, so editions in the reader's language
  // are more likely to be among them once they are put first.
  url.searchParams.set('maxResults', '40');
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
      languages: typeof info.language === 'string' ? [info.language.toLowerCase()] : [],
    };
  });
}

async function openLibrary(query: { q?: string; isbn?: string }): Promise<Found[]> {
  const url = new URL('https://openlibrary.org/search.json');
  if (query.isbn) url.searchParams.set('isbn', query.isbn);
  else url.searchParams.set('q', query.q ?? '');
  url.searchParams.set('limit', '20');
  url.searchParams.set('fields', 'key,title,author_name,number_of_pages_median,first_publish_year,publisher,isbn,cover_i,language');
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
      languages: (doc.language ?? []).map((code: string) => twoLetters[code] ?? code),
    };
  });
}

// One entry per book: the same title by the same author, with or without
// Turkish letters, is shown once, keeping the entry with the most filled in
// and the spelling with the Turkish letters.
function dedupe(list: Found[], lang: Lang): Found[] {
  const score = (b: Found) => (b.cover ? 4 : 0) + (b.pages ? 2 : 0) + (b.description ? 2 : 0) + (b.isbn ? 1 : 0);
  const seen = new Map<string, Found>();
  for (const book of list) {
    if (!book.title || !book.author) continue;
    const key = `${fold(book.title)}|${fold(book.author)}`;
    const prev = seen.get(key);
    if (!prev) {
      seen.set(key, book);
      continue;
    }
    const [kept, other] = score(book) > score(prev) ? [book, prev] : [prev, book];
    seen.set(key, { ...kept, title: betterSpelling(kept.title, other.title), author: betterSpelling(kept.author, other.author) });
  }
  // Editions in the reader's language first, then English, then the rest
  // (an unknown language counts as English); within each, bare entries (no
  // cover, no page count) sink. Otherwise the source's order is kept.
  const rank = (b: Found) => {
    const spoken = b.languages?.length ? b.languages : ['en'];
    const language = spoken.includes(lang) ? 0 : spoken.includes('en') ? 1 : 2;
    return language * 2 + (b.cover || b.pages ? 0 : 1);
  };
  return [...seen.values()]
    .map((book, index) => ({ book, index }))
    .sort((a, b) => rank(a.book) - rank(b.book) || a.index - b.index)
    .map(({ book: { languages: _, ...book } }) => book);
}

// --- Saving to the catalogue ------------------------------------------------

type Sent = {
  id: string;
  title?: string;
  author?: string;
  pages?: number;
  year?: number;
  publisher?: string;
  isbn?: string;
  cover?: string;
  description?: string;
  spine?: string;
  ink?: string;
  spineStyle?: string;
  format?: string;
};

const MAX_SAVE = 40;
const hex = (value: unknown, fallback: string) => (typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value) ? value : fallback);
const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;
const knownCover = (url: string | null | undefined) =>
  url && /^https:\/\/(covers\.openlibrary\.org|books\.google\.com|books\.googleusercontent\.com)\//.test(url) ? url : null;

// The book as its source has it, by the id the search gave it.
async function fromSource(id: string, key: string | undefined): Promise<Found | null> {
  try {
    if (id.startsWith('isbn-')) {
      const isbn = id.slice(5);
      const found = key ? await google(`isbn:${isbn}`, key).catch(() => []) : [];
      const hit = found.find((book) => book.isbn === isbn) ?? (await openLibrary({ isbn })).find((book) => book.isbn === isbn);
      return hit ?? null;
    }
    if (id.startsWith('gb-') && key) {
      const res = await fetch(`https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(id.slice(3))}?key=${key}`);
      if (!res.ok) return null;
      const item = await res.json();
      const info = item.volumeInfo ?? {};
      const thumb: string | undefined = info.imageLinks?.thumbnail ?? info.imageLinks?.smallThumbnail;
      return {
        id,
        title: clean(info.title, 200),
        author: clean((info.authors ?? []).join(', '), 120),
        pages: info.pageCount > 0 ? info.pageCount : null,
        year: Number.parseInt(String(info.publishedDate ?? '').slice(0, 4)) || null,
        publisher: clean(info.publisher, 120),
        isbn: null,
        cover: thumb ? thumb.replace(/^http:/, 'https:').replace('&edge=curl', '') : null,
        description: plain(info.description, 2000),
        source: 'google',
      };
    }
    if (id.startsWith('ol-')) {
      const found = await openLibrary({ q: `key:/works/${id.slice(3)}` });
      return found.find((book) => book.id === id) ?? null;
    }
  } catch (error) {
    console.warn('Source lookup failed', id, String(error));
  }
  return null;
}

async function save(req: Request, sent: Sent[]) {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'unauthorized' }, 401);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json({ error: 'unauthorized' }, 401);

  const wanted = sent
    .filter((book) => book && typeof book.id === 'string' && /^(isbn-97[89]\d{10}|gb-[\w-]{4,40}|ol-OL\d+[WM])$/.test(book.id))
    .slice(0, MAX_SAVE);
  if (!wanted.length) return json({ saved: 0 });
  const { data: known, error: knownError } = await admin.from('books').select('id').in('id', wanted.map((book) => book.id));
  if (knownError) return json({ error: 'catalogue' }, 500);
  const have = new Set((known ?? []).map((row) => row.id as string));
  const fresh = wanted.filter((book) => !have.has(book.id));

  const key = Deno.env.get('GOOGLE_BOOKS_KEY');
  const rows: Record<string, unknown>[] = [];
  // A few at a time, so a long import does not hit the sources all at once.
  for (let start = 0; start < fresh.length; start += 8) {
    const batch = fresh.slice(start, start + 8);
    const sources = await Promise.all(batch.map((book) => fromSource(book.id, key)));
    batch.forEach((book, index) => {
      const source = sources[index];
      const pages = source?.pages ?? (Number.isInteger(book.pages) && book.pages! >= 1 && book.pages! <= 10000 ? book.pages! : 240);
      // The source's words, but the app's spelling when it only adds the
      // Turkish letters the source left out (it took them from another
      // edition of the same book).
      const sentTitle = clean(book.title, 200);
      const title = source?.title ? betterSpelling(source.title, sentTitle) : sentTitle;
      if (!title) return;
      const sentAuthor = clean(book.author, 120);
      rows.push({
        id: book.id,
        title,
        author: source?.author ? betterSpelling(source.author, sentAuthor) : sentAuthor,
        pages,
        format: oneOf(book.format, ['pocket', 'standard', 'tall'] as const, pages < 140 ? 'pocket' : pages > 520 ? 'tall' : 'standard'),
        spine: hex(book.spine, '#7A6A4F'),
        ink: hex(book.ink, '#F4EDE2'),
        spine_style: oneOf(book.spineStyle, ['plain', 'banded', 'classic'] as const, 'plain'),
        year: source?.year ?? (Number.isInteger(book.year) && book.year! > 0 ? book.year : null),
        publisher: source?.publisher ?? clean(book.publisher, 120),
        isbn: source?.isbn ?? (book.id.startsWith('isbn-') ? book.id.slice(5) : null),
        cover_url: knownCover(source ? source.cover : book.cover),
        description: (source ? source.description : plain(book.description, 2000)) || null,
        created_by: auth.user.id,
      });
    });
  }
  if (rows.length) {
    const { error } = await admin.from('books').upsert(rows, { onConflict: 'id', ignoreDuplicates: true });
    if (error) {
      console.warn('Catalogue write failed', error.message);
      return json({ error: 'catalogue' }, 500);
    }
  }
  return json({ saved: rows.length });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  let body: { q?: string; isbn?: string; lang?: string; save?: Sent[] };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'bad body' }, 400);
  }
  if (Array.isArray(body.save)) return save(req, body.save);
  const q = clean(body.q, 120);
  const isbn = clean(body.isbn, 13).replace(/\D/g, '');
  if (!q && !/^97[89]\d{10}$/.test(isbn)) return json({ error: 'q or isbn needed' }, 400);
  const lang: Lang = body.lang === 'en' ? 'en' : 'tr';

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
  return json({ results: dedupe(results, lang) });
});
