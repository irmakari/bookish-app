import { type Book, bookById, type Mood } from '@/data/books';
import { fetchUnknownBooks, libraryState } from '@/features/library/libraryStore';
import { supabase } from '@/lib/supabase';

// The books the app suggests when a reader asks what to read next. Kept by
// the editors in the `picks` table, each with its moods and a line on what
// it is about. Read once per session.

export type Pick = { book: Book; moods: Mood[]; note: string };
export type PickMood = Mood | 'kisa';

let loading: Promise<{ bookId: string; moods: Mood[]; note: string }[]> | null = null;

function load() {
  if (!loading) {
    loading = (async () => {
      const { data, error } = await supabase.from('picks').select('book_id, moods, note');
      if (error) throw error;
      const rows = (data ?? []).map((row) => ({ bookId: row.book_id as string, moods: row.moods as Mood[], note: row.note as string }));
      await fetchUnknownBooks(rows.map((row) => row.bookId));
      return rows;
    })();
    // A failed read is tried again next time.
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}

// One book for this mood, at random, that is not on the reader's shelf
// and not the one just shown.
export async function pickFor(mood: PickMood, not?: string): Promise<Pick | null> {
  const shelf = libraryState().entries;
  const rows = await load();
  const choices = rows
    .map((row) => ({ ...row, book: bookById(row.bookId) }))
    .filter((row): row is typeof row & { book: Book } => !!row.book && !shelf[row.bookId])
    .filter((row) => (mood === 'kisa' ? row.book.pages < 200 : row.moods.includes(mood)));
  const fresh = choices.length > 1 ? choices.filter((row) => row.bookId !== not) : choices;
  const chosen = fresh[Math.floor(Math.random() * fresh.length)];
  return chosen ? { book: chosen.book, moods: chosen.moods, note: chosen.note } : null;
}
