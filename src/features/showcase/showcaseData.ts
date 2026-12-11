import { type Book, books, discoverBooks } from '@/data/books';
import type { Friend } from '@/data/feed';
import { type Avatar, EYES, HAIR, LIPS, SWEATER, TROUSERS } from '@/features/avatar/avatar';
import type { Challenge } from '@/features/challenges/challengeStore';
import type { Club, ClubMessage, ClubNote, OpenClub } from '@/features/club/clubStore';
import type { Sitting } from '@/features/club/roomStore';
import { SEATS } from '@/features/club/cafeScene';
import type { Entry, LoggedSession } from '@/features/library/libraryStore';
import type { ShelfEntry } from '@/features/shelf/layout';
import { currentDay } from '@/lib/today';

// The made-up world of the showcase (./showcase): a reader with a full shelf
// and a year of reading, a club in the middle of its book with its café full,
// and a challenge among friends. Every date is counted back from today, so it
// looks the same whenever it is opened. Nothing here is ever sent anywhere.

export const SHOWCASE_CLUB = 'vitrin-kulup';
export const SHOWCASE_CHALLENGE = 'vitrin-meydan';

const CLUB_BOOK = 'kurk-mantolu-madonna';
const CLUB_BOOK_ROW = 'vitrin-kulup-kitap';

const catalogue = [...books, ...discoverBooks];
const pagesOf = (id: string) => catalogue.find((book) => book.id === id)?.pages ?? 300;

// --- Dates ----------------------------------------------------------------

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
const at = (day: string, time = '09:00') => `${day}T${time}:00.000Z`;
// A time on a day before today, on the phone's own clock.
function clock(daysBack: number, time: string): string {
  const now = new Date();
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysBack, hours, minutes).toISOString();
}

// --- People ---------------------------------------------------------------

const names: [string, string][] = [
  ['Elif Yıldız', 'elifokuyor'],
  ['Mert Aydın', 'mertsayfa'],
  ['Zeynep Kaya', 'zeynepkitap'],
  ['Can Demir', 'candemir'],
  ['Defne Arslan', 'defnearslan'],
  ['Burak Şahin', 'buraksahin'],
  ['Ece Koç', 'ecekoc'],
  ['Emre Çelik', 'emrecelik'],
  ['Selin Öztürk', 'selinokur'],
  ['Kerem Aksoy', 'keremaksoy'],
  ['Nil Erdem', 'nilerdem'],
];
const people: Friend[] = names.map(([name, handle], index) => ({ id: `vitrin-kisi-${index + 1}`, name, handle }));
const [elif, mert, zeynep, can, defne, burak, ece, emre, selin, kerem, nil] = people;
const peopleById = Object.fromEntries(people.map((person) => [person.id, person]));

// --- The reader's shelf ---------------------------------------------------

// Books finished this year, in order, with the day each was finished on.
const finished: [string, string, number][] = [
  ['kucuk-prens', '01-20', 5],
  ['donusum', '02-10', 4],
  ['aylak-adam', '03-05', 4],
  ['beyaz-dis', '03-28', 5],
  ['kar', '04-25', 4],
  ['semaver', '05-12', 4],
  ['icimizdeki-seytan', '06-08', 5],
  ['calikusu', '07-02', 5],
  ['huzur', '07-30', 4],
  ['sinekli-bakkal', '08-24', 4],
  ['dava', '09-15', 5],
  ['masumiyet-muzesi', '10-12', 4],
  ['puslu-kitalar-atlasi', '11-03', 5],
  ['suc-ve-ceza', '11-27', 5],
];
const reading: [string, number][] = [
  [CLUB_BOOK, 140],
  ['tutunamayanlar', 412],
  ['saatleri-ayarlama', 120],
];
const toRead = ['yuzyillik-yalnizlik', 'benim-adim-kirmizi', 'madame-bovary', 'anayurt-oteli', 'sefiller', 'tehlikeli-oyunlar'];

const SUDOKU = 'vitrin-sudoku';
const CROSSWORD = 'vitrin-bulmaca';
const puzzleBook = (id: string, title: string, spine: string, ink: string): Book => ({
  id,
  title,
  author: 'Bulmaca',
  pages: 200,
  format: 'standard',
  spine,
  ink,
  spineStyle: 'banded',
  status: 'reading',
  idleDays: 0,
  year: 2026,
  publisher: '',
  hobby: true,
  puzzles: 200,
});

// A small, steady number from a day, so the same days are read every time.
function dayNumber(day: string): number {
  let hash = 7;
  for (const char of day) hash = (hash * 31 + char.charCodeAt(0)) % 1009;
  return hash;
}

function library(userId: string, today: string) {
  const year = today.slice(0, 4);
  const entries: Record<string, Entry> = {};
  const finishedOn = finished.map(([id, monthDay, rating]) => ({ id, day: `${year}-${monthDay}`, rating }));

  finishedOn.forEach(({ id, day, rating }, index) => {
    const started = index ? addDays(finishedOn[index - 1].day, 1) : `${year}-01-02`;
    entries[id] = {
      status: 'read',
      page: pagesOf(id),
      rating,
      notes: [],
      quotes: [],
      addedAt: at(started),
      startedAt: at(started),
      finishedAt: at(day, '21:30'),
      touchedAt: at(day, '21:30'),
    };
  });
  reading.forEach(([id, page], index) => {
    entries[id] = {
      status: 'reading',
      page,
      notes: [],
      quotes: [],
      addedAt: at(addDays(today, -40 + index * 5)),
      startedAt: at(addDays(today, -40 + index * 5)),
      touchedAt: at(today, '08:00'),
    };
  });
  toRead.forEach((id, index) => {
    entries[id] = { status: 'tbr', page: 0, notes: [], quotes: [], addedAt: at(addDays(today, -60 + index * 7)), touchedAt: at(today, '08:00') };
  });

  // The little prince's journal, for its page.
  const prince = entries['kucuk-prens'];
  const princeDay = finishedOn[0].day;
  prince.paper = 'cream';
  prince.quotes = [
    { id: 'vitrin-alinti-1', page: 72, text: 'İnsan ancak yüreğiyle baktığında doğruyu görebilir. Asıl görülmesi gereken gözle görülmez.', createdAt: at(addDays(princeDay, -3)) },
    { id: 'vitrin-alinti-2', page: 74, text: 'Gülünü senin için önemli kılan, ona harcadığın zamandır.', createdAt: at(addDays(princeDay, -2)) },
  ];
  prince.notes = [
    { id: 'vitrin-not-1', page: 18, text: 'Çocukken okuduğumda başka bir kitapmış. Şimdi her sayfada duruyorum.', createdAt: at(addDays(princeDay, -9)) },
    { id: 'vitrin-not-2', page: 70, text: 'Tilkiyle tanıştığı bölüm… Evcilleştirmek, bağ kurmak demek. Bunu bir yere yazmalıyım.', createdAt: at(addDays(princeDay, -4)) },
    { id: 'vitrin-not-3', page: 96, text: 'Son sayfa. Bir süre gökyüzüne bakıp yıldızları dinledim.', createdAt: at(princeDay, '21:30') },
  ];
  prince.stickers = [
    { id: 'vitrin-etiket-1', kind: 'star', createdAt: at(princeDay) },
    { id: 'vitrin-etiket-2', kind: 'heart', createdAt: at(princeDay) },
    { id: 'vitrin-etiket-3', kind: 'moon', createdAt: at(princeDay) },
  ];

  // The club book carries a note or two of the reader's own.
  entries[CLUB_BOOK].notes = [
    { id: 'vitrin-not-4', page: 56, text: 'Raif Efendi’nin defteri elime geçmiş gibi hissettim.', createdAt: at(addDays(today, -6)), shared: true },
  ];

  // Two puzzle books on the hobby shelf.
  entries[SUDOKU] = { status: 'reading', page: 86, notes: [], quotes: [], addedAt: at(addDays(today, -50)), touchedAt: at(today), hobby: true, puzzleKind: 'sudoku', puzzles: 200 };
  entries[CROSSWORD] = { status: 'reading', page: 41, notes: [], quotes: [], addedAt: at(addDays(today, -30)), touchedAt: at(today), hobby: true, puzzleKind: 'crossword', puzzles: 120 };
  const custom = {
    [SUDOKU]: puzzleBook(SUDOKU, 'Sudoku', '#1f2a3d', '#c9a05a'),
    [CROSSWORD]: { ...puzzleBook(CROSSWORD, 'Kare Bulmaca', '#7a2433', '#e9dcc4'), puzzles: 120 },
  };

  // Read most days since January, and every day since the first of October,
  // so the last months' paintings are whole.
  const sessions: LoggedSession[] = [];
  const everyDaySince = `${year}-10-01`;
  for (let day = `${year}-01-01`; day <= today; day = addDays(day, 1)) {
    const number = dayNumber(day);
    if (day < everyDaySince && number % 10 >= 7) continue;
    const book = finishedOn.find((entry) => entry.day >= day)?.id ?? reading[number % reading.length][0];
    sessions.push({ date: day, bookId: book, pages: 18 + (number % 40), minutes: 20 + (number % 45) });
  }

  return { userId, loaded: true, entries, custom, sessions };
}

function shelf(): ShelfEntry[] {
  return [
    { decor: 'ivy' },
    CLUB_BOOK,
    'tutunamayanlar',
    'saatleri-ayarlama',
    { decor: 'cat' },
    'kucuk-prens',
    'aylak-adam',
    { decor: 'nazar' },
    { break: true },
    { painting: 'starry-night' },
    { painting: 'great-wave', above: true },
    { decor: 'tabby' },
    'suc-ve-ceza',
    'puslu-kitalar-atlasi',
    'masumiyet-muzesi',
    'dava',
    { decor: 'plant' },
    { break: true },
    { stack: ['huzur', 'calikusu'] },
    { decor: 'coffee' },
    'sinekli-bakkal',
    'icimizdeki-seytan',
    'semaver',
    'kar',
    { decor: 'candle' },
    { break: true },
    'beyaz-dis',
    'donusum',
    { decor: 'globe' },
    'yuzyillik-yalnizlik',
    'benim-adim-kirmizi',
    'madame-bovary',
    { decor: 'ginger' },
  ];
}

function puzzleDays(today: string) {
  const days = (count: number, every: number) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, index) => addDays(today, -index))
        .filter((day) => dayNumber(day) % every !== 0)
        .map((day) => [day, 1 + (dayNumber(day) % 3)]),
    );
  return { [SUDOKU]: days(21, 4), [CROSSWORD]: days(14, 3) };
}

// --- The club -------------------------------------------------------------

function club(userId: string, today: string) {
  const members = [elif, mert, zeynep, can, defne, burak, ece, emre, selin, kerem, nil];
  const theClub: Club = {
    id: SHOWCASE_CLUB,
    name: 'Pazar Sabahı Okurları',
    about: 'Her ay bir kitap, her pazar sohbet. Kahveni al, gel.',
    color: '#2F4A3A',
    owner: elif.id,
    inviteCode: 'PAZAR7',
    maxMembers: 20,
    isPublic: true,
    members: [{ userId: elif.id, role: 'owner' }, { userId, role: 'member' }, ...members.slice(1).map((person) => ({ userId: person.id, role: 'member' as const }))],
    current: { id: CLUB_BOOK_ROW, bookId: CLUB_BOOK, status: 'current', startsOn: addDays(today, -10), endsOn: addDays(today, 17) },
    past: [
      { id: 'vitrin-kulup-kitap-2', bookId: 'puslu-kitalar-atlasi', status: 'done', startsOn: addDays(today, -45), endsOn: addDays(today, -12) },
      { id: 'vitrin-kulup-kitap-3', bookId: 'dava', status: 'done', startsOn: addDays(today, -80), endsOn: addDays(today, -47) },
    ],
  };

  const pages: [Friend, number][] = [
    [elif, 152],
    [mert, 118],
    [zeynep, 131],
    [can, 74],
    [defne, 96],
    [burak, 160],
    [ece, 88],
    [emre, 125],
    [selin, 103],
    [kerem, 139],
    [nil, 61],
  ];
  const progress = Object.fromEntries(
    pages.map(([person, page]) => [`${person.id}:${CLUB_BOOK}`, { page, status: page >= pagesOf(CLUB_BOOK) ? 'read' : 'reading' }]),
  );

  // The chat, oldest first, the last two evenings at the phone's own clock:
  // [who, page, text, days back, time, answers].
  const lines: [string, number, string, number, string, string?][] = [
    [elif.id, 12, 'Günaydın herkese! Bu ayın kitabına başladık, ilk izlenimler nasıl?', 2, '09:12'],
    [mert.id, 34, 'Raif Efendi’nin sessizliği beni şimdiden sardı.', 2, '09:40'],
    [zeynep.id, 41, 'Defteri bulduğu sahnede bir an durdum, nefesimi tutmuşum.', 2, '12:05'],
    [can.id, 58, 'Ben her akşam bir bölüm okuyorum, yavaş yavaş ☕️', 2, '18:31'],
    [defne.id, 72, 'O sessizliğin altında koca bir dünya var.', 2, '19:02', 'm2'],
    [userId, 80, 'Berlin bölümlerine geldim, dil çok güzel akıyor.', 1, '08:47'],
    [ece.id, 88, 'Pazar buluşmasına kim geliyor? Kafede yer ayırayım mı?', 1, '12:20'],
    [burak.id, 90, 'Ben varım! 🙋', 1, '12:24'],
    [selin.id, 95, 'Ben de geliyorum, kitabı bitirmiş olurum umarım 📚', 1, '13:10'],
    [emre.id, 103, 'Sergideki tabloyu ilk gördüğü an… Bence kitabın kalbi orası.', 1, '19:45'],
    [kerem.id, 110, 'Kesinlikle. O sayfayı üç kere okudum.', 1, '20:02', 'm10'],
    [elif.id, 115, 'Okuma odası açık bu arada, akşam beraber okuyalım 📖', 1, '21:15'],
    [nil.id, 61, 'Geldim! Şömine yanındaki koltuk benim 😄', 1, '21:22'],
  ];
  const messages: ClubMessage[] = lines.map(([who, page, text, back, time, answers], index) => ({
    id: `m${index + 1}`,
    clubId: SHOWCASE_CLUB,
    userId: who,
    clubBookId: CLUB_BOOK_ROW,
    page,
    text,
    createdAt: clock(back, time),
    ...(answers ? { replyTo: answers } : {}),
  }));

  const notes: ClubNote[] = [
    { id: 'vitrin-kulup-not-1', clubBookId: CLUB_BOOK_ROW, userId: zeynep.id, page: 41, text: 'Defterin ilk satırları bütün kitabın tonunu veriyor.', createdAt: clock(2, '12:30') },
    { id: 'vitrin-kulup-not-2', clubBookId: CLUB_BOOK_ROW, userId: emre.id, page: 103, text: 'Tablonun karşısında geçen o uzun dakikalar…', createdAt: clock(1, '19:50') },
    { id: 'vitrin-kulup-not-3', clubBookId: CLUB_BOOK_ROW, userId: userId, page: 56, text: 'Raif Efendi’nin defteri elime geçmiş gibi hissettim.', createdAt: clock(3, '22:10') },
  ];

  const openClubs: OpenClub[] = [
    { id: 'vitrin-acik-1', name: 'Gece Kuşları', about: 'Gece yarısından sonra okuyanlar.', bookId: 'saatleri-ayarlama', endsOn: addDays(today, 20), members: 14, seats: 20 },
    { id: 'vitrin-acik-2', name: 'Klasikler Masası', about: 'Kalın kitaplardan korkmayanlar.', bookId: 'suc-ve-ceza', endsOn: addDays(today, 25), members: 9, seats: 10 },
    { id: 'vitrin-acik-3', name: 'Kısa ve Öz', about: 'Ayda iki ince kitap.', bookId: 'donusum', endsOn: addDays(today, 9), members: 6, seats: 10 },
  ];

  return {
    userId,
    loaded: true,
    clubs: [theClub],
    people: peopleById,
    progress,
    notes: { [CLUB_BOOK_ROW]: notes },
    messages: { [SHOWCASE_CLUB]: messages },
    // The last three lines are still unread.
    seen: { [SHOWCASE_CLUB]: clock(1, '19:50') },
    openClubs,
  };
}

// --- The challenge --------------------------------------------------------

function challenges(userId: string, today: string) {
  const monthStart = `${today.slice(0, 8)}01`;
  const challenge: Challenge = {
    id: SHOWCASE_CHALLENGE,
    title: 'Kış Okuma Maratonu',
    kind: 'pages',
    target: 1500,
    startsOn: monthStart,
    endsOn: `${today.slice(0, 8)}31`,
    owner: mert.id,
    inviteCode: 'KIS26',
    members: [userId, mert.id, zeynep.id, can.id, defne.id],
    pending: [],
  };
  return {
    userId,
    loaded: true,
    challenges: [challenge],
    people: peopleById,
    progress: { [SHOWCASE_CHALLENGE]: { [mert.id]: 512, [zeynep.id]: 438, [can.id]: 296, [defne.id]: 361 } },
    picked: {},
    invites: [],
  };
}

// --- The café -------------------------------------------------------------

const looks: [Avatar['body'], number, number, number][] = [
  ['woman', 6, 2, 1],
  ['man', 1, 5, 3],
  ['woman', 3, 7, 0],
  ['man', 2, 3, 2],
  ['woman', 8, 9, 1],
  ['man', 0, 10, 0],
  ['woman', 0, 4, 4],
  ['man', 7, 1, 2],
  ['woman', 4, 8, 6],
  ['man', 5, 6, 1],
];
const lookOf = ([body, hair, sweater, trousers]: (typeof looks)[number], index: number): Avatar => ({
  body,
  hair: HAIR[hair].color,
  sweater: SWEATER[sweater].color,
  trousers: TROUSERS[trousers].color,
  eyes: EYES[index % EYES.length].color,
  lips: LIPS[index % LIPS.length].color,
});

// Seats in the part of the café the room opens on, so nobody is out of sight.
const seats = [
  'long-0',
  'long-2',
  'round-a-left',
  'round-a-right',
  'round-c-back',
  'round-d-left',
  'round-f-right',
  'round-g-left',
  'round-j-right',
  'armchair-right',
];

// The readers in the club's café right now.
export function showcaseRoom() {
  const readers = [elif, mert, zeynep, burak, ece, emre, selin, kerem, nil, defne];
  const avatars = Object.fromEntries(readers.map((person, index) => [person.id, lookOf(looks[index], index)]));
  const known = seats.filter((id) => SEATS.some((seat) => seat.id === id));
  const now = Date.now();
  const sittings: Sitting[] = readers.slice(0, known.length).map((person, index) => {
    const minutes = 12 + ((index * 17) % 70);
    return {
      id: `vitrin-oturus-${index + 1}`,
      clubId: SHOWCASE_CLUB,
      userId: person.id,
      seat: known[index],
      bookId: index % 4 === 3 ? 'tutunamayanlar' : CLUB_BOOK,
      startedAt: now - minutes * 60_000,
      confirmedAt: now - 60_000,
      pausedAt: null,
      pausedSeconds: 0,
    };
  });
  return { rooms: { [SHOWCASE_CLUB]: sittings }, avatars, mine: null, known: true };
}

// --- All of it, as the phone keeps it -------------------------------------

// What the showcase writes into the phone's copy, by key, for this account.
// Profile and avatar are laid over the reader's own.
export function showcaseCopies(userId: string, profile: object | null): Record<string, string> {
  const today = currentDay();
  const json = (value: unknown) => JSON.stringify(value);
  const avatar: Avatar = { body: 'woman', hair: HAIR[3].color, sweater: SWEATER[1].color, trousers: TROUSERS[1].color, eyes: EYES[2].color, lips: LIPS[1].color };
  const year = Number(today.slice(0, 4));
  const november = 10;
  return {
    [`bookish.library.${userId}`]: json(library(userId, today)),
    [`bookish.shelf.${userId}`]: json(shelf()),
    [`bookish.paintings.${userId}`]: json({ [`${year}-${november}`]: 'starry-night' }),
    [`bookish.puzzleDays.${userId}`]: json(puzzleDays(today)),
    [`bookish.clubs.${userId}`]: json(club(userId, today)),
    [`bookish.challenges.${userId}`]: json(challenges(userId, today)),
    [`bookish.profile.${userId}`]: json({ ...profile, name: 'Deniz Yalın', handle: 'denizokuyor', bio: 'Kahve, kedi, kitap.', avatarUri: undefined }),
    [`bookish.avatar.${userId}`]: json(avatar),
  };
}
