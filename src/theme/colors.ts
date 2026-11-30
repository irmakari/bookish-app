import 'expo-sqlite/localStorage/install';

export const palette = {
  ink: '#2A1F1A',
  walnut: '#5B3A29',
  walnutPressed: '#472C1F',
  oldPage: '#F4EDE2',
  paper: '#FBF7F0',
  kraft: '#D8C2A5',
  sepia: '#7A6152',
  muted: '#968273',
  hairline: '#E6DACB',
  tan: '#B9A089',
} as const;

// Semantic roles. Components use these, never the raw palette, so the
// identity can be tuned in one place.
const paper = {
  // Pages are an old-page cream; cards and controls sit on top in paper.
  background: palette.oldPage,
  surface: palette.paper,
  highlight: palette.kraft,
  surfacePressed: palette.hairline,
  border: palette.hairline,
  borderStrong: palette.tan,

  text: palette.ink,
  textSecondary: palette.sepia,
  textMuted: palette.muted,
  textOnAccent: palette.paper,

  accent: palette.walnut,
  accentPressed: palette.walnutPressed,
  placeholder: palette.tan,

  danger: '#8C3A2B',
  shadow: palette.ink,

  // The block that opens the shelf page: the book being read right now.
  hero: palette.kraft,
  heroText: palette.ink,
  heroTextSecondary: palette.walnut,
  heroAction: palette.walnut,
  heroActionText: palette.paper,

  // The bookcase. A warm oak frame around a deep walnut back, so the
  // colourful spines are what the eye lands on.
  caseFrame: '#9A7254',
  caseFrameLight: '#B58D6C',
  caseFrameDark: '#7A573E',
  caseBack: '#3A281E',
  caseBackDeep: '#2C1E16',
  caseShelf: '#8A6449',
  bulb: '#FFE3A8',
  dust: '#E8DCCB',
};

export type ColorName = keyof typeof paper;
type Theme = { dark: boolean; colors: Record<ColorName, string> };

// Night reading: the page is a dark study, cards a shade lighter, and a
// candle-light tan is the one warm light thing.
const night: Theme['colors'] = {
  background: '#16110E',
  surface: '#231B16',
  highlight: '#4A382C',
  surfacePressed: '#33271F',
  border: '#33271F',
  borderStrong: '#55443A',

  text: '#F1E7DA',
  textSecondary: '#C6B09C',
  textMuted: '#96806F',
  textOnAccent: '#211812',

  accent: '#D8B58E',
  accentPressed: '#C29E77',
  placeholder: '#6E5A4C',

  danger: '#E08A74',
  shadow: '#000000',

  hero: '#2A2019',
  heroText: '#F1E7DA',
  heroTextSecondary: '#C6B09C',
  heroAction: '#D8B58E',
  heroActionText: '#211812',

  caseFrame: '#4A3528',
  caseFrameLight: '#5C4434',
  caseFrameDark: '#36261C',
  caseBack: '#140E0B',
  caseBackDeep: '#0D0907',
  caseShelf: '#3E2C21',
  bulb: '#FFD488',
  dust: '#6A5A4C',
};

export const themes = {
  paper: { dark: false, colors: paper },
  night: { dark: true, colors: night },
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof themes;
export const themeNames = Object.keys(themes) as ThemeName[];

// Kept on the device: it is read before any screen draws.
const KEY = 'bookish.theme';

function savedTheme(): ThemeName {
  try {
    const saved = localStorage.getItem(KEY);
    return saved && saved in themes ? (saved as ThemeName) : 'paper';
  } catch {
    return 'paper';
  }
}

let current: ThemeName = savedTheme();

// One object for the life of the app, refilled when the theme changes, so
// everything reading `colors.x` at render time picks the new value up.
export const colors: Record<ColorName, string> = { ...themes[current].colors };

// Bumped on every change; themed styles rebuild when it moves.
let version = 0;

export function themeVersion(): number {
  return version;
}

export function currentTheme(): ThemeName {
  return current;
}

export function isDarkTheme(): boolean {
  return themes[current].dark;
}

export function applyTheme(name: ThemeName) {
  current = name;
  try {
    localStorage.setItem(KEY, name);
  } catch {
    // A theme that is not remembered still applies for this session.
  }
  Object.assign(colors, themes[name].colors);
  version += 1;
}

// A hex colour at the given opacity, for washes over spines and pages.
export function withAlpha(hex: string, alpha: number): string {
  const value = parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

// A hex colour mixed toward black (negative) or white (positive).
export function shade(hex: string, amount: number): string {
  const value = parseInt(hex.slice(1), 16);
  const target = amount < 0 ? 0 : 255;
  const t = Math.abs(amount);
  const mix = (c: number) => Math.round(c + (target - c) * t);
  const r = mix((value >> 16) & 255);
  const g = mix((value >> 8) & 255);
  const b = mix(value & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

// Whether light text reads better than dark on this colour.
export function isDarkColor(hex: string): boolean {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 150;
}
