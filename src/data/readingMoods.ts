// How a reading felt, picked by the reader when they log it. Not a book's
// tone (books' `moods`, used by picks): the reader's own word for that
// sitting. Kept in step with the check on reading_sessions.mood.

import { localized, t } from '@/i18n';

export type ReadingMood = 'merakli' | 'huzurlu' | 'duygulandim' | 'heyecanli' | 'dusunceli' | 'sikildim';

export const readingMoods: { mood: ReadingMood; label: string }[] = [
  {
    mood: 'merakli',
    get label() {
      return t().readingMoods.merakli;
    },
  },
  {
    mood: 'huzurlu',
    get label() {
      return t().readingMoods.huzurlu;
    },
  },
  {
    mood: 'duygulandim',
    get label() {
      return t().readingMoods.duygulandim;
    },
  },
  {
    mood: 'heyecanli',
    get label() {
      return t().readingMoods.heyecanli;
    },
  },
  {
    mood: 'dusunceli',
    get label() {
      return t().readingMoods.dusunceli;
    },
  },
  {
    mood: 'sikildim',
    get label() {
      return t().readingMoods.sikildim;
    },
  },
];

export const readingMoodLabel: Record<ReadingMood, string> = localized((strings) => strings.readingMoods);

export function isReadingMood(value: unknown): value is ReadingMood {
  return typeof value === 'string' && value in readingMoodLabel;
}

// How often each mood was picked, most often first; moods never picked are left out.
export function countMoods(moods: (ReadingMood | undefined)[]): { mood: ReadingMood; label: string; count: number }[] {
  const counts = new Map<ReadingMood, number>();
  for (const mood of moods) if (mood) counts.set(mood, (counts.get(mood) ?? 0) + 1);
  return readingMoods
    .filter((each) => counts.has(each.mood))
    .map((each) => ({ mood: each.mood, label: each.label, count: counts.get(each.mood) ?? 0 }))
    .sort((a, b) => b.count - a.count);
}
