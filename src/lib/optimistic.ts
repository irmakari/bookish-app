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

// Adds an item at the end of its list, in place of one with the same id: a
// comment sent again may already be there, read back from the account.
export function putById<T extends { id: string }>(lists: Record<string, T[]>, key: string, item: T): Record<string, T[]> {
  return { ...lists, [key]: [...(lists[key] ?? []).filter((each) => each.id !== item.id), item] };
}

// Something sent that got no yes, its words given back to the field. If the
// answer was only lost, it may be on the server already; the same words sent
// again to the same place go with the same id, which the server then keeps
// once.
export type Unsent = { place: string; text: string; id: string };

export function idToSend(unsent: Unsent | null, place: string, text: string, fresh: () => string): string {
  return unsent && unsent.place === place && unsent.text === text ? unsent.id : fresh();
}
