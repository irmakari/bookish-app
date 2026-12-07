// What is wrong with a book typed in by hand, field by field: `missing`,
// `range` (a number out of bounds), or null when the field is fine.

export type BookFields = { title: string; author: string; pages: string; year: string };
export type Problem = 'missing' | 'range' | null;

export const MAX_PAGES = 5000;

export function bookProblems(fields: BookFields, thisYear = new Date().getFullYear()): Record<keyof BookFields, Problem> {
  const pages = Number(fields.pages);
  const year = Number(fields.year);
  return {
    title: fields.title.trim() ? null : 'missing',
    author: fields.author.trim() ? null : 'missing',
    pages: !fields.pages ? 'missing' : pages < 1 || pages > MAX_PAGES ? 'range' : null,
    // The year may be left out. Next year's books are often printed this year.
    year: fields.year && (year < 1000 || year > thisYear + 1) ? 'range' : null,
  };
}
