import { ExtensionStorage } from '@bacons/apple-targets';
import * as Application from 'expo-application';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { paintedDays, readingDates } from '@/data/readingLog';
import { libraryState, myBooks, useLibrary } from '@/features/library/libraryStore';
import { usePaintings } from '@/features/year/paintingChoice';
import { type Painting, piecesOf } from '@/features/year/paintings';
import { useLanguage } from '@/i18n';
import { localIso } from '@/lib/dates';

// The home screen widgets live outside the app, so the app leaves them a
// small snapshot of what they draw in the App Group both can read. The
// widgets work out the day themselves (the streak, this week, which month
// it is), so the snapshot only changes when the reader does something.
// The reading days in it come from the reading log, which decides what a
// reading day is; Snapshot.swift only counts the run from them, with the
// same rule as the app's streakEndingOn.

// The App Group is "group." and the app's own bundle id (app.config.js):
// Bookish and Bookish Dev each have their own, and the widget follows the
// app's. Read from the installed app itself, not from the dev server's
// config, which may have been started for the other variant.
const APP_GROUP = `group.${Application.applicationId ?? 'com.irmakari.bookish'}`;
const KEY = 'snapshot';
// The app's language, for the widgets' and the Live Activity's own words
// (targets/widget/Words.swift). Kept apart from the snapshot, which is
// emptied on sign-out: the signed-out widget still speaks the language.
const LANGUAGE_KEY = 'language';
// Days of reading sent along: two years, so even a long streak is counted
// whole on the widget, as in the app.
const DAYS_KEPT = 730;

const storage = Platform.OS === 'ios' ? new ExtensionStorage(APP_GROUP) : null;

type CanvasSnapshot = {
  // YYYY-MM, so the widget can tell when the month has turned.
  month: string;
  title: string;
  artist: string;
  days: number;
  painted: number;
  columns: number;
  rows: number;
  palette: string[];
  // One character per square, row by row: the palette index (0-9, then
  // a-z) of a set stone, or '.' for bare canvas.
  cells: string;
};

const CELL = '0123456789abcdefghijklmnopqrstuvwxyz';

function canvasOf(painting: Painting, year: number, month: number, painted: number): CanvasSnapshot {
  const days = new Date(year, month + 1, 0).getDate();
  const columns = painting.rows[0].length;
  const rows = painting.rows.length;
  const cells = Array<string>(columns * rows).fill('.');
  for (const piece of piecesOf(painting, days).slice(0, painted)) {
    for (const cell of piece.cells) cells[cell] = CELL[piece.colour];
  }
  return {
    month: `${year}-${String(month + 1).padStart(2, '0')}`,
    title: painting.title,
    artist: painting.artist,
    days,
    painted,
    columns,
    rows,
    palette: painting.palette.map((entry) => entry.color),
    cells: cells.join(''),
  };
}

// The book being read, the one opened last.
function currentBook() {
  const { entries } = libraryState();
  const book = myBooks()
    .filter((candidate) => candidate.status === 'reading' && !candidate.hobby)
    .sort((a, b) => (entries[b.id]?.touchedAt ?? '').localeCompare(entries[a.id]?.touchedAt ?? ''))[0];
  if (!book) return null;
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    page: book.page ?? 0,
    pages: book.pages,
    // Only a cover on the web can be fetched by the widget; a photo still
    // on the phone waits until it has been uploaded.
    cover: book.coverUri?.startsWith('https://') ? book.coverUri : null,
    spine: book.spine,
    ink: book.ink,
  };
}

function snapshot(paintingFor: (year: number, month: number) => Painting) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const oldest = localIso(new Date(year, month, now.getDate() - DAYS_KEPT));

  const readDates = readingDates().filter((date) => date >= oldest);
  const painted = paintedDays(year, month);
  const next = new Date(year, month + 1, 1);

  return {
    version: 1,
    book: currentBook(),
    readDates,
    painting: canvasOf(paintingFor(year, month), year, month, painted),
    // Next month's canvas, still bare, for the first days of a month the
    // app has not been opened in yet.
    nextPainting: canvasOf(paintingFor(next.getFullYear(), next.getMonth()), next.getFullYear(), next.getMonth(), 0),
  };
}

let last = '';

function write(value: string | null) {
  if (!storage || value === last) return;
  last = value ?? '';
  if (value) storage.set(KEY, value);
  else storage.remove(KEY);
  ExtensionStorage.reloadWidget();
}

// Keeps the widgets in step with the reader's library while signed in, and
// empties them on sign-out. Null while sign-in is still being read at
// launch: the widget keeps its snapshot rather than flashing signed out.
export function useWidgetSync(signedIn: boolean | null) {
  const library = useLibrary();
  const paintingFor = usePaintings();
  const language = useLanguage();

  useEffect(() => {
    if (!storage) return;
    storage.set(LANGUAGE_KEY, language);
    ExtensionStorage.reloadWidget();
  }, [language]);

  useEffect(() => {
    if (!storage || signedIn === null) return;
    if (!signedIn) {
      write(null);
      return;
    }
    // A moment's wait, so a burst of changes is written once. The
    // painting's title is in the app's language, so a change of language
    // writes it again.
    const timer = setTimeout(() => write(JSON.stringify(snapshot(paintingFor))), 400);
    return () => clearTimeout(timer);
  }, [signedIn, library, paintingFor, language]);

  // Back in the app on a new day or month: refresh the canvas.
  useEffect(() => {
    if (!storage || !signedIn) return;
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') write(JSON.stringify(snapshot(paintingFor)));
    });
    return () => subscription.remove();
  }, [signedIn, paintingFor]);
}
