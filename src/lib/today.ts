import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { todayIso } from './dates';

// Today, kept current. An app left open over midnight, or brought back days
// later, would otherwise go on showing the day it was opened: the candle
// unlit, the calendar a month behind, Wrapped on last year. The day is
// checked again each time the app comes to the front and at midnight.

let day = todayIso();
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

function check() {
  const now = todayIso();
  if (now !== day) {
    day = now;
    listeners.forEach((listener) => listener());
  }
  untilMidnight();
}

function untilMidnight() {
  clearTimeout(timer);
  const next = new Date();
  next.setHours(24, 0, 1, 0);
  timer = setTimeout(check, next.getTime() - Date.now());
}

untilMidnight();
AppState.addEventListener('change', (state) => {
  if (state === 'active') check();
});

export function currentDay(): string {
  return day;
}

// Told when the day turns over.
export function onDayChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Re-renders the caller when the day turns over; returns today.
export function useToday(): string {
  return useSyncExternalStore(onDayChange, currentDay);
}
