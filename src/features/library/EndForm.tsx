import type { Book } from '@/data/books';
import type { ReadingMood } from '@/data/readingMoods';
import { Button } from '@/components/ui';
import { MoodPicker } from '@/features/library/MoodPicker';
import { ProgressField, useProgressEntry } from '@/features/library/ProgressField';

// Where a reading ended, on the reading screen or in a club's reading
// room: as a page or, for a book followed by percentage, as a percentage;
// with the mood of the reading.
export function EndForm({
  book,
  startPage,
  mood,
  onMood,
  onSave,
}: {
  book: Book;
  startPage: number;
  mood: ReadingMood | null;
  onMood: (mood: ReadingMood | null) => void;
  onSave: (page: number) => void;
}) {
  const entry = useProgressEntry(book, startPage);
  const value = entry.page ?? startPage;
  const read = value > startPage ? `${value - startPage} sayfa okudun` : null;
  const hint = entry.percent
    ? [`Yaklaşık ${value}. sayfa`, read].filter(Boolean).join(' · ')
    : (read ?? `Başladığın sayfa: ${startPage}`);
  return (
    <>
      <ProgressField book={book} entry={entry} hint={hint} />
      <MoodPicker value={mood} onChange={onMood} />
      <Button label="Kaydet" disabled={!!entry.problem} onPress={() => onSave(value)} />
    </>
  );
}
