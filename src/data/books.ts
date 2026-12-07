import { localized } from '@/i18n';

// Mock catalogue for the prototype. Spine colours stand in for the colour
// that will later be taken from each cover photo.

// 'none' is a book from the catalogue that is not on the reader's shelf.
export type BookStatus = 'reading' | 'tbr' | 'read' | 'dnf' | 'none';

export type Mood = 'huzunlu' | 'merak' | 'hafif' | 'yogun' | 'komik';

// How tall the book stands on the shelf, as a share of the shelf's height.
export type BookFormat = 'pocket' | 'standard' | 'tall';

export type SpineStyle =
  // A plain coloured spine with the title running up it.
  | 'plain'
  // A band of a second colour across the top and bottom.
  | 'banded'
  // Thin gold rules, like a cloth-bound classic.
  | 'classic';

export type Book = {
  id: string;
  title: string;
  author: string;
  pages: number;
  format: BookFormat;
  spine: string;
  // Second colour, for bands, rules and the author's name.
  ink: string;
  spineStyle: SpineStyle;
  status: BookStatus;
  // Pages read, for books being read.
  page?: number;
  rating?: number;
  // Days since the book was last opened or touched in the app.
  idleDays: number;
  year: number;
  publisher: string;
  // Lying flat on the shelf instead of standing, in a short stack.
  lying?: boolean;
  moods?: Mood[];
  // A photo of the reader's own copy, or the publisher's cover found
  // online, used instead of the drawn cover.
  coverUri?: string;
  isbn?: string;
  // The back-cover text, for books found online.
  description?: string;
  // The colour of the reader's ribbon in it, when they picked one.
  ribbon?: string;
  // A puzzle book on the reader's hobby shelf (features/hobby): `page` is
  // puzzles solved, out of `puzzles`, and it never counts as reading.
  hobby?: boolean;
  puzzles?: number;
};

export const books: Book[] = [
  {
    id: 'kurk-mantolu-madonna',
    title: 'Kürk Mantolu Madonna',
    author: 'Sabahattin Ali',
    pages: 160,
    format: 'standard',
    spine: '#8E2F2A',
    ink: '#F3E3C8',
    spineStyle: 'banded',
    status: 'read',
    rating: 5,
    idleDays: 40,
    year: 1943,
    publisher: 'Yapı Kredi Yayınları',
  },
  {
    id: 'tutunamayanlar',
    title: 'Tutunamayanlar',
    author: 'Oğuz Atay',
    pages: 724,
    format: 'tall',
    spine: '#1F2A36',
    ink: '#E9C46A',
    spineStyle: 'classic',
    status: 'reading',
    page: 312,
    idleDays: 1,
    year: 1972,
    publisher: 'İletişim Yayınları',
  },
  {
    id: 'icimizdeki-seytan',
    title: 'İçimizdeki Şeytan',
    author: 'Sabahattin Ali',
    pages: 264,
    format: 'standard',
    spine: '#2E4A3B',
    ink: '#EBDDC3',
    spineStyle: 'plain',
    status: 'read',
    rating: 4,
    idleDays: 90,
    year: 1940,
    publisher: 'Yapı Kredi Yayınları',
  },
  {
    id: 'saatleri-ayarlama',
    title: 'Saatleri Ayarlama Enstitüsü',
    author: 'Ahmet Hamdi Tanpınar',
    pages: 382,
    format: 'tall',
    spine: '#C8A15A',
    ink: '#2A1F1A',
    spineStyle: 'classic',
    status: 'tbr',
    idleDays: 210,
    year: 1961,
    publisher: 'Dergâh Yayınları',
  },
  {
    id: 'masumiyet-muzesi',
    title: 'Masumiyet Müzesi',
    author: 'Orhan Pamuk',
    pages: 592,
    format: 'tall',
    spine: '#D9C7A7',
    ink: '#7A2E2E',
    spineStyle: 'banded',
    status: 'read',
    rating: 4,
    idleDays: 120,
    year: 2008,
    publisher: 'Yapı Kredi Yayınları',
  },
  {
    id: 'semaver',
    title: 'Semaver',
    author: 'Sait Faik Abasıyanık',
    pages: 128,
    format: 'pocket',
    spine: '#5E8C8A',
    ink: '#F6EEDC',
    spineStyle: 'plain',
    status: 'read',
    rating: 5,
    idleDays: 15,
    year: 1936,
    publisher: 'Yapı Kredi Yayınları',
  },
  {
    id: 'ask',
    title: 'Aşk',
    author: 'Elif Şafak',
    pages: 420,
    format: 'standard',
    spine: '#B5485D',
    ink: '#FBEFE6',
    spineStyle: 'plain',
    status: 'dnf',
    page: 140,
    idleDays: 300,
    year: 2009,
    publisher: 'Doğan Kitap',
  },
  {
    id: 'kar',
    title: 'Kar',
    author: 'Orhan Pamuk',
    pages: 436,
    format: 'standard',
    spine: '#E8E4DA',
    ink: '#2B3A55',
    spineStyle: 'banded',
    status: 'tbr',
    idleDays: 95,
    year: 2002,
    publisher: 'Yapı Kredi Yayınları',
  },
  {
    id: 'tehlikeli-oyunlar',
    title: 'Tehlikeli Oyunlar',
    author: 'Oğuz Atay',
    pages: 480,
    format: 'tall',
    spine: '#3A2E4F',
    ink: '#E3B5A4',
    spineStyle: 'plain',
    status: 'tbr',
    idleDays: 20,
    year: 1973,
    publisher: 'İletişim Yayınları',
  },
  {
    id: 'huzur',
    title: 'Huzur',
    author: 'Ahmet Hamdi Tanpınar',
    pages: 416,
    format: 'standard',
    spine: '#4F6D8A',
    ink: '#F1E6D2',
    spineStyle: 'classic',
    status: 'reading',
    page: 88,
    idleDays: 6,
    year: 1949,
    publisher: 'Dergâh Yayınları',
  },
  {
    id: 'sefiller',
    title: 'Sefiller',
    author: 'Victor Hugo',
    pages: 1488,
    format: 'tall',
    spine: '#6B2D2D',
    ink: '#D9B25F',
    spineStyle: 'classic',
    status: 'tbr',
    idleDays: 400,
    year: 1862,
    publisher: 'İş Bankası Kültür',
  },
  {
    id: 'kucuk-prens',
    title: 'Küçük Prens',
    author: 'Antoine de Saint-Exupéry',
    pages: 112,
    format: 'pocket',
    spine: '#F0C987',
    ink: '#28426B',
    spineStyle: 'plain',
    status: 'read',
    rating: 5,
    idleDays: 60,
    year: 1943,
    publisher: 'Can Yayınları',
  },
  {
    id: 'suc-ve-ceza',
    title: 'Suç ve Ceza',
    author: 'Fyodor Dostoyevski',
    pages: 687,
    format: 'tall',
    spine: '#262321',
    ink: '#C9A46A',
    spineStyle: 'classic',
    status: 'read',
    rating: 5,
    idleDays: 200,
    year: 1866,
    publisher: 'İş Bankası Kültür',
  },
  {
    id: 'bir-gun-tek-basina',
    title: 'Bir Gün Tek Başına',
    author: 'Vüs\'at O. Bener',
    pages: 224,
    format: 'pocket',
    spine: '#A3B18A',
    ink: '#2A2F22',
    spineStyle: 'plain',
    status: 'tbr',
    idleDays: 8,
    year: 1984,
    publisher: 'Yapı Kredi Yayınları',
  },
  {
    id: 'yuzyillik-yalnizlik',
    title: 'Yüzyıllık Yalnızlık',
    author: 'Gabriel García Márquez',
    pages: 464,
    format: 'standard',
    spine: '#D9822B',
    ink: '#2C1B10',
    spineStyle: 'banded',
    status: 'read',
    rating: 4,
    idleDays: 140,
    year: 1967,
    publisher: 'Can Yayınları',
  },
  {
    id: 'puslu-kitalar-atlasi',
    title: 'Puslu Kıtalar Atlası',
    author: 'İhsan Oktay Anar',
    pages: 240,
    format: 'standard',
    spine: '#7D5A3C',
    ink: '#F1DFC0',
    spineStyle: 'classic',
    status: 'read',
    rating: 5,
    idleDays: 35,
    year: 1995,
    publisher: 'İletişim Yayınları',
  },
  {
    id: 'dava',
    title: 'Dava',
    author: 'Franz Kafka',
    pages: 256,
    format: 'pocket',
    spine: '#9AA3A8',
    ink: '#1E2225',
    spineStyle: 'plain',
    status: 'tbr',
    idleDays: 160,
    year: 1925,
    publisher: 'Can Yayınları',
    lying: true,
  },
  {
    id: 'donusum',
    title: 'Dönüşüm',
    author: 'Franz Kafka',
    pages: 96,
    format: 'pocket',
    spine: '#C25B3F',
    ink: '#FBE9DA',
    spineStyle: 'plain',
    status: 'read',
    rating: 4,
    idleDays: 70,
    year: 1915,
    publisher: 'Can Yayınları',
    lying: true,
  },
  {
    id: 'beyaz-dis',
    title: 'Beyaz Diş',
    author: 'Jack London',
    pages: 296,
    format: 'standard',
    spine: '#EDE6D6',
    ink: '#5B3A29',
    spineStyle: 'banded',
    status: 'read',
    rating: 3,
    idleDays: 250,
    year: 1906,
    publisher: 'İş Bankası Kültür',
  },
  {
    id: 'madame-bovary',
    title: 'Madame Bovary',
    author: 'Gustave Flaubert',
    pages: 400,
    format: 'standard',
    spine: '#5C7457',
    ink: '#F2E3C6',
    spineStyle: 'classic',
    status: 'tbr',
    idleDays: 75,
    year: 1857,
    publisher: 'İş Bankası Kültür',
  },
  {
    id: 'calikusu',
    title: 'Çalıkuşu',
    author: 'Reşat Nuri Güntekin',
    pages: 544,
    format: 'standard',
    spine: '#C98F9B',
    ink: '#3B1F27',
    spineStyle: 'plain',
    status: 'read',
    rating: 4,
    idleDays: 330,
    year: 1922,
    publisher: 'İnkılâp Kitabevi',
  },
  {
    id: 'benim-adim-kirmizi',
    title: 'Benim Adım Kırmızı',
    author: 'Orhan Pamuk',
    pages: 472,
    format: 'standard',
    spine: '#A3262A',
    ink: '#F2D8A8',
    spineStyle: 'banded',
    status: 'tbr',
    idleDays: 12,
    year: 1998,
    publisher: 'Yapı Kredi Yayınları',
  },
  {
    id: 'aylak-adam',
    title: 'Aylak Adam',
    author: 'Yusuf Atılgan',
    pages: 184,
    format: 'pocket',
    spine: '#E3D5B8',
    ink: '#3B2A20',
    spineStyle: 'banded',
    status: 'read',
    rating: 5,
    idleDays: 21,
    year: 1959,
    publisher: 'Yapı Kredi Yayınları',
  },
  {
    id: 'anayurt-oteli',
    title: 'Anayurt Oteli',
    author: 'Yusuf Atılgan',
    pages: 136,
    format: 'pocket',
    spine: '#3F5A63',
    ink: '#F0E2C8',
    spineStyle: 'plain',
    status: 'read',
    rating: 4,
    idleDays: 16,
    year: 1973,
    publisher: 'Yapı Kredi Yayınları',
  },
  {
    id: 'sinekli-bakkal',
    title: 'Sinekli Bakkal',
    author: 'Halide Edib Adıvar',
    pages: 384,
    format: 'standard',
    spine: '#9C5B3B',
    ink: '#F6E7CF',
    spineStyle: 'classic',
    status: 'read',
    rating: 4,
    idleDays: 2,
    year: 1936,
    publisher: 'Can Yayınları',
  },
];

// Books in the catalogue that are not on the reader's shelf, for Discover.
const discover = (
  id: string,
  title: string,
  author: string,
  pages: number,
  spine: string,
  ink: string,
  spineStyle: SpineStyle,
  year: number,
  publisher: string,
  moods: Mood[],
): Book => ({
  id,
  title,
  author,
  pages,
  format: pages < 220 ? 'pocket' : pages > 450 ? 'tall' : 'standard',
  spine,
  ink,
  spineStyle,
  status: 'none',
  idleDays: 0,
  year,
  publisher,
  moods,
});

export const discoverBooks: Book[] = [
  discover('kuyucakli-yusuf', 'Kuyucaklı Yusuf', 'Sabahattin Ali', 232, '#6E3B2E', '#F1DDBF', 'banded', 1937, 'Yapı Kredi Yayınları', ['huzunlu', 'yogun']),
  discover('bir-bilim-adaminin-romani', 'Bir Bilim Adamının Romanı', 'Oğuz Atay', 296, '#2F3E46', '#E8D5A9', 'classic', 1975, 'İletişim Yayınları', ['merak', 'yogun']),
  discover('mai-ve-siyah', 'Mai ve Siyah', 'Halit Ziya Uşaklıgil', 344, '#284B63', '#F2E8CF', 'classic', 1897, 'Can Yayınları', ['huzunlu']),
  discover('ince-memed', 'İnce Memed', 'Yaşar Kemal', 436, '#A44A3F', '#F6E7CB', 'banded', 1955, 'Yapı Kredi Yayınları', ['yogun', 'merak']),
  discover('kafamda-bir-tuhaflik', 'Kafamda Bir Tuhaflık', 'Orhan Pamuk', 480, '#E6B655', '#3A2A1E', 'plain', 2014, 'Yapı Kredi Yayınları', ['merak']),
  discover('yaban', 'Yaban', 'Yakup Kadri Karaosmanoğlu', 216, '#7C8B5A', '#F4EBD6', 'plain', 1932, 'İletişim Yayınları', ['huzunlu', 'yogun']),
  discover('yabanci', 'Yabancı', 'Albert Camus', 112, '#D8D2C2', '#1F1F1F', 'banded', 1942, 'Can Yayınları', ['merak', 'yogun']),
  discover('korluk', 'Körlük', 'José Saramago', 336, '#F2F0EA', '#9B2226', 'plain', 1995, 'Kırmızı Kedi', ['yogun', 'merak']),
  discover('fareler-ve-insanlar', 'Fareler ve İnsanlar', 'John Steinbeck', 112, '#B07D48', '#2A1F1A', 'plain', 1937, 'Sel Yayıncılık', ['huzunlu']),
  discover('bulbulu-oldurmek', 'Bülbülü Öldürmek', 'Harper Lee', 360, '#5E6B7A', '#F5E6C8', 'classic', 1960, 'Sel Yayıncılık', ['merak']),
  discover('kasagi', 'Kaşağı', 'Ömer Seyfettin', 96, '#D47A4B', '#FFF4E3', 'plain', 1919, 'Can Yayınları', ['huzunlu', 'hafif']),
  discover('nasreddin-hoca', 'Nasreddin Hoca Fıkraları', 'Derleme', 144, '#E9C46A', '#5B3A29', 'banded', 1950, 'İş Bankası Kültür', ['komik', 'hafif']),
];

// The shared catalogue: just the books. Whether one is being read, its page
// and its rating belong to each reader and come from their library.
export const catalogue: Book[] = [...books, ...discoverBooks].map((book) => ({
  ...book,
  status: 'none',
  page: undefined,
  rating: undefined,
  idleDays: 0,
}));

// The reader's library lays their own state (status, page, rating) and the
// books they added by hand over the catalogue. It registers itself here so
// this file stays free of app state.
type Resolver = (id: string, base: Book | undefined) => Book | undefined;
let resolve: Resolver = (_, base) => base;

export function setBookResolver(next: Resolver) {
  resolve = next;
}

export function bookById(id: string): Book | undefined {
  return resolve(
    id,
    catalogue.find((book) => book.id === id),
  );
}

// The catalogue entry alone, without the reader's state on top.
export function baseBook(id: string): Book | undefined {
  return catalogue.find((book) => book.id === id);
}

export const statusLabel: Record<BookStatus, string> = localized((strings) => strings.status);

export const moodLabel: Record<Mood, string> = localized((strings) => strings.moods);

// A to-read book untouched this long starts gathering dust.
export const DUST_AFTER_DAYS = 60;

// Dust gets thicker with time, up to a full coat after a year.
export function dustLevel(book: Book): number {
  if (book.status !== 'tbr' || book.idleDays < DUST_AFTER_DAYS) return 0;
  return Math.min(1, (book.idleDays - DUST_AFTER_DAYS) / 300 + 0.25);
}

export function progress(book: Book): number {
  if (!book.page) return 0;
  return Math.min(1, book.page / book.pages);
}
