import { useCallback, useEffect, useSyncExternalStore } from 'react';

import { paintingById } from '@/data/specialPaintings';
import { supabase } from '@/lib/supabase';

import { type Painting, paintingFor } from './paintings';

// The painting a reader picked for a month: a special one's id, or OWN when
// they chose to keep the month's own. A month with nothing stored was never
// chosen, and is painted as its own. Kept with the account (profiles.
// paintings), so every device and the widget agree, with a copy on the
// device for a quick start.
const cacheKey = (userId: string) => `bookish.paintings.${userId}`;
// Before choices were kept per account there was one copy for the device.
const LEGACY_KEY = 'bookish.paintings';
const OWN = 'own';
const listeners = new Set<() => void>();

type Choices = Record<string, string>;

function read(key: string): Choices | null {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as Choices) : null;
  } catch {
    return null;
  }
}

let owner: string | null = null;
let choices: Choices = {};

function publish(next: Choices) {
  choices = next;
  if (owner) {
    try {
      localStorage.setItem(cacheKey(owner), JSON.stringify(next));
    } catch {
      // Still picked for this session.
    }
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const monthKey = (year: number, month: number) => `${year}-${month}`;

// Swaps in the signed-in reader's choices: the device's copy, then the
// account's. Choices made on this device before they were kept with the
// account are carried over once.
export function usePaintingSync(userId: string | null) {
  useEffect(() => {
    owner = userId;
    if (!userId) {
      publish({});
      return;
    }
    const legacy = read(LEGACY_KEY);
    // Until the account answers, this account's copy, or the old shared one.
    publish(read(cacheKey(userId)) ?? legacy ?? {});
    let current = true;
    supabase
      .from('profiles')
      .select('paintings')
      .eq('id', userId)
      .single()
      .then(({ data, error }) => {
        // Before the column exists the device's copy simply stays.
        if (!current || error || !data) return;
        const server = (data.paintings ?? {}) as Choices;
        const merged = legacy ? { ...legacy, ...server } : server;
        publish(merged);
        if (legacy) {
          try {
            localStorage.removeItem(LEGACY_KEY);
          } catch {
            // Tried again next time.
          }
          if (Object.keys(merged).length !== Object.keys(server).length) save(userId, merged);
        }
      });
    return () => {
      current = false;
    };
  }, [userId]);
}

function save(userId: string, next: Choices) {
  supabase
    .from('profiles')
    .update({ paintings: next })
    .eq('id', userId)
    .then(({ error }) => {
      if (error) console.warn('Painting choice not saved', error.message);
    });
}

// Picks a special painting for the month, or the month's own with null.
export function choosePainting(year: number, month: number, id: string | null) {
  const next = { ...choices, [monthKey(year, month)]: id ?? OWN };
  publish(next);
  if (owner) save(owner, next);
}

// The painting each month is being painted as: the one picked for it, or
// the month's own.
export function usePaintings(): (year: number, month: number) => Painting {
  const picked = useSyncExternalStore(subscribe, () => choices);
  // The same function until a choice changes, so effects that depend on it
  // (the widget's snapshot) do not run on every render.
  return useCallback(
    (year: number, month: number) => paintingById(picked[monthKey(year, month)] ?? '') ?? paintingFor(month),
    [picked],
  );
}

// Whether the reader has picked the month's painting yet, own or special.
export function useHasChosen(year: number, month: number): boolean {
  const picked = useSyncExternalStore(subscribe, () => choices);
  return monthKey(year, month) in picked;
}
