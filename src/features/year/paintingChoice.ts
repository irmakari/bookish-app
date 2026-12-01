import { useSyncExternalStore } from 'react';

import { paintingById } from '@/data/specialPaintings';

import { type Painting, paintingFor } from './paintings';

// The painting a reader picked for a month: a special one's id, or OWN when
// they chose to keep the month's own. A month with nothing stored was never
// chosen, and is painted as its own. Kept on the device, by month.
const KEY = 'bookish.paintings';
const OWN = 'own';
const listeners = new Set<() => void>();

function load(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

let choices = load();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const monthKey = (year: number, month: number) => `${year}-${month}`;

// Picks a special painting for the month, or the month's own with null.
export function choosePainting(year: number, month: number, id: string | null) {
  const next = { ...choices, [monthKey(year, month)]: id ?? OWN };
  choices = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Still picked for this session.
  }
  listeners.forEach((listener) => listener());
}

// The painting each month is being painted as: the one picked for it, or
// the month's own.
export function usePaintings(): (year: number, month: number) => Painting {
  const picked = useSyncExternalStore(subscribe, () => choices);
  return (year, month) =>
    paintingById(picked[monthKey(year, month)] ?? '') ?? paintingFor(month);
}

// Whether the reader has picked the month's painting yet, own or special.
export function useHasChosen(year: number, month: number): boolean {
  const picked = useSyncExternalStore(subscribe, () => choices);
  return monthKey(year, month) in picked;
}
