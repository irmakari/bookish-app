import { useSyncExternalStore } from 'react';

import { applyTheme, currentTheme, type ThemeName } from '@/theme';

const listeners = new Set<() => void>();

export function setTheme(name: ThemeName) {
  if (name === currentTheme()) return;
  applyTheme(name);
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTheme(): ThemeName {
  return useSyncExternalStore(subscribe, currentTheme);
}
