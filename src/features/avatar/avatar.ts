import { useSyncExternalStore } from 'react';

// A reader's avatar in the club's reading room: one of two ready-drawn
// characters, with the colour of their hair, sweater and trousers, and of
// their eyes and lips, chosen from a short list each. The lists hold only
// colours that sit well in the café's warm light, so no choice looks out of
// place there.
//
// Prototype: the avatar is kept on this phone only. Other members do not see
// it yet; that needs it saved with the account.

export type Body = 'woman' | 'man';

export type Avatar = {
  body: Body;
  hair: string;
  sweater: string;
  trousers: string;
  eyes: string;
  lips: string;
};

export type Swatch = { color: string; name: string };

export const HAIR: Swatch[] = [
  { color: '#22201f', name: 'Siyah' },
  { color: '#3b2a20', name: 'Koyu kahve' },
  { color: '#5a3a26', name: 'Kahverengi' },
  { color: '#7a3a1c', name: 'Kestane' },
  { color: '#9c3f1e', name: 'Kızıl' },
  { color: '#8a6a3e', name: 'Koyu sarı' },
  { color: '#c9a05a', name: 'Sarı' },
  { color: '#a9a49c', name: 'Gümüş' },
  { color: '#d98aa6', name: 'Pembe' },
];

export const SWEATER: Swatch[] = [
  { color: '#7a2433', name: 'Bordo' },
  { color: '#c8962e', name: 'Hardal' },
  { color: '#e9dcc4', name: 'Krem' },
  { color: '#2f5a43', name: 'Orman yeşili' },
  { color: '#8fa58a', name: 'Adaçayı' },
  { color: '#2c3e5c', name: 'Lacivert' },
  // Bluer than it looks here: the café's warm light takes some of the blue.
  { color: '#94c4ff', name: 'Bebek mavisi' },
  { color: '#b5583a', name: 'Kiremit' },
  { color: '#d4a3a8', name: 'Gül kurusu' },
  { color: '#a597c9', name: 'Lavanta' },
  { color: '#3a3633', name: 'Antrasit' },
];

export const TROUSERS: Swatch[] = [
  { color: '#26324f', name: 'Lacivert' },
  { color: '#4f6f96', name: 'Kot mavisi' },
  { color: '#5b4232', name: 'Kahverengi' },
  { color: '#a07a52', name: 'Deve tüyü' },
  { color: '#5c6136', name: 'Haki' },
  { color: '#3a3633', name: 'Antrasit' },
  { color: '#1d1d1f', name: 'Siyah' },
];

export const EYES: Swatch[] = [
  { color: '#3b2618', name: 'Koyu kahve' },
  { color: '#6b4226', name: 'Kahverengi' },
  { color: '#4f7a45', name: 'Yeşil' },
  { color: '#3f76ad', name: 'Mavi' },
  { color: '#7a7f8c', name: 'Gri' },
];

export const LIPS: Swatch[] = [
  { color: '#c9756b', name: 'Doğal' },
  { color: '#d98a8f', name: 'Pembe' },
  { color: '#b5524f', name: 'Kırmızı' },
  { color: '#8f3b46', name: 'Bordo' },
];

export const DEFAULT_AVATAR: Avatar = {
  body: 'woman',
  hair: HAIR[2].color,
  sweater: SWEATER[0].color,
  trousers: TROUSERS[0].color,
  eyes: EYES[1].color,
  lips: LIPS[0].color,
};

// A colour as it shows in the café: everything there is lit by warm lamps,
// and the characters' pictures carry that light, so a colour laid on them
// carries it too.
export function inCafeLight(hex: string) {
  const light = [1, 0.92, 0.8];
  const channels = [1, 3, 5].map((at, index) => Math.round(parseInt(hex.slice(at, at + 2), 16) * light[index] * 0.97));
  return `#${channels.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

function hash(text: string) {
  let value = 0;
  for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(value);
}

// A steady made-up avatar for someone who has not chosen one: the same
// person always gets the same colours.
export function avatarFor(seed: string, body: Body): Avatar {
  const pick = (list: Swatch[], salt: string) => list[hash(`${seed}-${salt}`) % list.length].color;
  return {
    body,
    hair: pick(body === 'man' ? HAIR.slice(0, 8) : HAIR, 'hair'),
    sweater: pick(SWEATER, 'sweater'),
    trousers: pick(TROUSERS, 'trousers'),
    eyes: pick(EYES, 'eyes'),
    lips: pick(LIPS, 'lips'),
  };
}

const KEY = 'bookish.avatar';
const listeners = new Set<() => void>();
let saved = load();

function load(): Avatar | null {
  try {
    const text = localStorage.getItem(KEY);
    return text ? { ...DEFAULT_AVATAR, ...(JSON.parse(text) as Partial<Avatar>) } : null;
  } catch {
    return null;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function saveAvatar(avatar: Avatar) {
  saved = avatar;
  try {
    localStorage.setItem(KEY, JSON.stringify(avatar));
  } catch {
    // Kept for this session only.
  }
  listeners.forEach((listener) => listener());
}

// The reader's own avatar, or null while they have not made one.
export function useSavedAvatar(): Avatar | null {
  return useSyncExternalStore(subscribe, () => saved);
}
