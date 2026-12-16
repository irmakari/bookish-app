// Taking back what the screen showed before the account answered, once it
// has said no.

// The lists by key without the item the account did not take. The same
// lists come back when it is not there, so nothing redraws.
export function dropById<T extends { id: string }>(lists: Record<string, T[]>, key: string, id: string): Record<string, T[]> {
  const list = lists[key];
  if (!list?.some((item) => item.id === id)) return lists;
  return { ...lists, [key]: list.filter((item) => item.id !== id) };
}

// What a refused change set goes back to what it was before, unless it has
// been changed again since: that later change is the reader's latest word.
// Null when there is nothing to take back.
export function undoRefused<T extends object>(current: T, before: T, change: Partial<T>): Partial<T> | null {
  const back: Partial<T> = {};
  let any = false;
  for (const key of Object.keys(change) as (keyof T)[]) {
    if (current[key] !== change[key]) continue;
    back[key] = before[key];
    any = true;
  }
  return any ? back : null;
}
