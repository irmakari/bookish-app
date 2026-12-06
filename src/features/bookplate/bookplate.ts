import { useEffect, useSyncExternalStore } from 'react';

import { supabase } from '@/lib/supabase';

// The reader's ex libris: the label on the inside of every book's cover
// that says whose book it is. The reader picks its style, whether it shows
// their name or their @handle, and a small ornament. Kept with the profile
// (profiles.bookplate), so friends see it on books on the reader's shelf.

export type BookplateStyle = 'classic' | 'framed' | 'stamp' | 'label';
export type BookplateName = 'name' | 'handle';
export type BookplateOrnament = 'none' | 'flower' | 'star' | 'leaf' | 'moon' | 'cat';

export type Bookplate = { style: BookplateStyle; name: BookplateName; ornament: BookplateOrnament };

export const DEFAULT_BOOKPLATE: Bookplate = { style: 'classic', name: 'name', ornament: 'none' };

export const STYLES: { value: BookplateStyle; label: string }[] = [
  { value: 'classic', label: 'El yazısı' },
  { value: 'framed', label: 'Çerçeveli' },
  { value: 'stamp', label: 'Mühür' },
  { value: 'label', label: 'Kütüphane etiketi' },
];

export const NAMES: { value: BookplateName; label: string }[] = [
  { value: 'name', label: 'Adın' },
  { value: 'handle', label: '@kullanıcı adın' },
];

export const ORNAMENTS: { value: BookplateOrnament; label: string }[] = [
  { value: 'none', label: 'Süssüz' },
  { value: 'flower', label: 'Çiçek' },
  { value: 'star', label: 'Yıldız' },
  { value: 'leaf', label: 'Yaprak' },
  { value: 'moon', label: 'Ay' },
  { value: 'cat', label: 'Kedi' },
];

const pick = <T extends string>(value: unknown, options: { value: T }[], fallback: T): T =>
  options.some((option) => option.value === value) ? (value as T) : fallback;

// What the account holds, made safe: anything unknown falls back to the default.
export function bookplateFrom(raw: unknown): Bookplate {
  const row = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    style: pick(row.style, STYLES, DEFAULT_BOOKPLATE.style),
    name: pick(row.name, NAMES, DEFAULT_BOOKPLATE.name),
    ornament: pick(row.ornament, ORNAMENTS, DEFAULT_BOOKPLATE.ornament),
  };
}

// Other readers' bookplates, asked for when one of their books is opened.
const others = new Map<string, Bookplate>();
const asked = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// The bookplate of the reader whose book this is, or the default while it is
// on its way (or if they never made one).
export function useBookplateOf(userId: string | undefined): Bookplate {
  useSyncExternalStore(subscribe, () => version);
  useEffect(() => {
    if (!userId || asked.has(userId)) return;
    asked.add(userId);
    supabase
      .from('profiles')
      .select('bookplate')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data, error }) => {
        // Before the column is in the database the question fails; the
        // default stands.
        if (error || !data) return;
        others.set(userId, bookplateFrom(data.bookplate));
        version += 1;
        listeners.forEach((listener) => listener());
      });
  }, [userId]);
  return (userId && others.get(userId)) || DEFAULT_BOOKPLATE;
}
