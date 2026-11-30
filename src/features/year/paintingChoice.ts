import { useSyncExternalStore } from 'react';

import { specialPaintings } from '@/data/specialPaintings';

import { type Painting, paintingFor } from './paintings';

// The special painting a reader picked for a month, in place of that
// month's own. Kept on the device, by month.
const KEY = 'bookish.paintings';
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

// Picks a special painting for the month, or goes back to its own with null.
export function choosePainting(year: number, month: number, id: string | null) {
  const next = { ...choices };
  if (id) next[monthKey(year, month)] = id;
  else delete next[monthKey(year, month)];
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
    specialPaintings.find((painting) => painting.id === picked[monthKey(year, month)]) ?? paintingFor(month);
}
