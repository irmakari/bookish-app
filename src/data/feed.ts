import { type Book, bookById } from './books';

// Mock friends for the prototype. Quotes and notes below are placeholder
// lines written for the mock, not real quotations from the books.
export type Friend = { id: string; name: string; handle: string };

export const friends: Record<string, Friend> = {
  ece: { id: 'ece', name: 'Ece', handle: 'ecereads' },
  mert: { id: 'mert', name: 'Mert', handle: 'mertokur' },
  zeynep: { id: 'zeynep', name: 'Zeynep', handle: 'zeyneptbr' },
  can: { id: 'can', name: 'Can', handle: 'canvekitap' },
  selin: { id: 'selin', name: 'Selin', handle: 'selinsayfa' },
};

// A note a friend left at a page of a book you are reading. It stays shut
// until you reach that page, so nothing is spoiled.
export type PageNote = { friend: Friend; page: number; text: string; when: string };

export type FeedItem =
  | { kind: 'finished'; id: string; friend: Friend; book: Book; rating: number; review: string; when: string; likes: number; comments: number }
  | { kind: 'quote'; id: string; friend: Friend; book: Book; page: number; quote: string; when: string; likes: number; comments: number }
  | { kind: 'shelf'; id: string; friend: Friend; books: Book[]; when: string; likes: number; comments: number }
  | { kind: 'postit'; id: string; friend: Friend; book: Book; note: string; when: string }
  | { kind: 'started'; id: string; friend: Friend; book: Book; when: string; likes: number; comments: number }
  | { kind: 'update'; id: string; friend: Friend; book: Book; page: number; text: string; when: string; likes: number; comments: number };

export type Comment = { id: string; friend: Friend; text: string; when: string };

// A few replies under the first posts, for the mock.
export const seedComments: Record<string, Comment[]> = {
  q1: [
    { id: 'c1', friend: friends.zeynep, text: 'Bu cümleyi ben de çizmiştim!', when: '2 sa önce' },
    { id: 'c2', friend: friends.can, text: 'Raif Efendi’yi bir daha okumak istedim şimdi.', when: '1 sa önce' },
  ],
  f1: [{ id: 'c3', friend: friends.mert, text: 'Sıradaki kitabım bu olacak.', when: '3 sa önce' }],
  q2: [{ id: 'c4', friend: friends.ece, text: 'Olric’in ağzından çıkmış gibi 🙂', when: 'dün' }],
};

const book = (id: string) => bookById(id) as Book;

export const pageNotes: { book: Book; notes: PageNote[] } = {
  book: book('tutunamayanlar'),
  notes: [
    { friend: friends.ece, page: 64, text: 'Selim’in intiharıyla açılması... ilk sayfadan yıktı beni.', when: '3 hafta önce' },
    { friend: friends.can, page: 140, text: 'Olric’i çok seveceksin, şimdiden söyleyeyim.', when: '2 hafta önce' },
    { friend: friends.zeynep, page: 290, text: 'Ansiklopedi bölümünü atlama, en komik yer orası.', when: '5 gün önce' },
    { friend: friends.ece, page: 340, text: 'Turgut’un o kararı verdiği sahne var ya, bitirince konuşalım.', when: '4 gün önce' },
    { friend: friends.mert, page: 455, text: 'Burada kitabı bırakıp bir saat yürüdüm.', when: 'dün' },
    { friend: friends.selin, page: 610, text: 'Son yüz sayfa bambaşka bir kitap gibi.', when: '2 sa önce' },
  ],
};

export const feed: FeedItem[] = [
  {
    kind: 'postit',
    id: 'p1',
    friend: friends.mert,
    book: book('kar'),
    note: 'Bunu kışın oku, kar yağarken. İnan bana 🙂',
    when: '1 sa önce',
  },
  {
    kind: 'quote',
    id: 'q1',
    friend: friends.ece,
    book: book('kurk-mantolu-madonna'),
    page: 87,
    quote: 'Hayatta en kolay şey kendini başkasının yerine koymak, en zor şey de başkasını kendi yerine koymaktır.',
    when: '3 sa önce',
    likes: 24,
    comments: 5,
  },
  {
    kind: 'finished',
    id: 'f1',
    friend: friends.zeynep,
    book: book('puslu-kitalar-atlasi'),
    rating: 5,
    review: 'Bir masal, bir felsefe kitabı ve bir İstanbul haritası. Bitirince hemen başa dönmek istedim.',
    when: '5 sa önce',
    likes: 18,
    comments: 3,
  },
  {
    kind: 'shelf',
    id: 's1',
    friend: friends.can,
    books: [book('sefiller'), book('madame-bovary'), book('suc-ve-ceza'), book('yuzyillik-yalnizlik')],
    when: 'dün',
    likes: 9,
    comments: 1,
  },
  {
    kind: 'started',
    id: 'st1',
    friend: friends.selin,
    book: book('saatleri-ayarlama'),
    when: 'dün',
    likes: 6,
    comments: 2,
  },
  {
    kind: 'quote',
    id: 'q2',
    friend: friends.mert,
    book: book('tutunamayanlar'),
    page: 221,
    quote: 'Benim, kendime göre bir dünyam var. Kimseye zararı dokunmayan bir dünya.',
    when: '2 gün önce',
    likes: 41,
    comments: 8,
  },
  {
    kind: 'finished',
    id: 'f2',
    friend: friends.ece,
    book: book('semaver'),
    rating: 4,
    review: 'Sait Faik’in denizi, balıkçıları, sabah çayları. Kısa ama insanın içini ısıtıyor.',
    when: '3 gün önce',
    likes: 12,
    comments: 2,
  },
];
