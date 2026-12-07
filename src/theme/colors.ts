import 'expo-sqlite/localStorage/install';
import { localized } from '@/i18n';

export const palette = {
  ink: '#1F2A22',
  forest: '#2F4A3A',
  forestPressed: '#233A2D',
  sage: '#EEF0E7',
  paper: '#F8F9F3',
  sageLight: '#D6DEC8',
  moss: '#56685A',
  muted: '#7F8B80',
  hairline: '#DDE2D3',
  lichen: '#AEB8A3',
  brass: '#B8893B',
} as const;

// Semantic roles. Components use these, never the raw palette, so the
// identity can be tuned in one place.
const paper = {
  // An old library: sage-tinted paper, forest-green ink, brass fittings.
  background: palette.sage,
  surface: palette.paper,
  highlight: palette.sageLight,
  surfacePressed: palette.hairline,
  border: palette.hairline,
  borderStrong: palette.lichen,

  text: palette.ink,
  textSecondary: palette.moss,
  textMuted: palette.muted,
  textOnAccent: palette.paper,

  accent: palette.forest,
  accentPressed: palette.forestPressed,
  placeholder: palette.lichen,

  danger: '#9A3B2E',
  shadow: palette.ink,

  // The block that opens the shelf page: the book being read right now.
  hero: palette.sageLight,
  heroText: palette.ink,
  heroTextSecondary: palette.forest,
  heroAction: palette.forest,
  heroActionText: palette.paper,

  // The bookcase: a weathered oak frame around a deep green back, like a
  // library's painted shelves, so the colourful spines stand out.
  caseFrame: '#7A6A4F',
  caseFrameLight: '#968566',
  caseFrameDark: '#5E513C',
  caseBack: '#2E3B31',
  caseBackDeep: '#222C25',
  caseShelf: '#6B5C44',
  bulb: '#FFE3A8',
  dust: '#E4E2D3',

  // A deep and a soft version of the theme's own colour, for the few big
  // coloured moments (the year's story, the wrapped card). Always deep
  // enough for light text, and soft enough for dark text.
  brand: palette.forest,
  brandSoft: palette.sageLight,
  brandMuted: '#9DB09A',
};

export type ColorName = keyof typeof paper;
type Theme = { dark: boolean; colors: Record<ColorName, string> };

// Night reading: a dark green study under a brass lamp.
const night: Theme['colors'] = {
  background: '#121815',
  surface: '#1C2420',
  highlight: '#2E3A32',
  surfacePressed: '#27312B',
  border: '#27312B',
  borderStrong: '#46534A',

  text: '#E8ECE2',
  textSecondary: '#B3BEB0',
  textMuted: '#87938A',
  textOnAccent: '#141A16',

  accent: '#C9A65A',
  accentPressed: '#B39148',
  placeholder: '#5C6A60',

  danger: '#E08A74',
  shadow: '#000000',

  hero: '#1F2A24',
  heroText: '#E8ECE2',
  heroTextSecondary: '#B3BEB0',
  heroAction: '#C9A65A',
  heroActionText: '#141A16',

  caseFrame: '#3E3829',
  caseFrameLight: '#4D4634',
  caseFrameDark: '#2E291E',
  caseBack: '#0E1411',
  caseBackDeep: '#090D0B',
  caseShelf: '#342F23',
  bulb: '#FFD488',
  dust: '#5A6358',

  brand: '#2F4A3A',
  brandSoft: '#D6DEC8',
  brandMuted: '#9DB09A',
};

// Ink: a fountain pen on warm paper. Squid's-ink navy for the buttons, with
// neutral charcoal text so the navy reads as a colour, not as more text.
const ink: Theme['colors'] = {
  background: '#F3F1EC',
  surface: '#FBFAF7',
  highlight: '#E2E7F3',
  surfacePressed: '#E6E4DD',
  border: '#E3E1DA',
  borderStrong: '#B3B7C2',

  text: '#1C1F26',
  textSecondary: '#2F456E',
  textMuted: '#828A9C',
  textOnAccent: '#FBFAF7',

  accent: '#031536',
  accentPressed: '#020C1C',
  placeholder: '#B3B7C2',

  danger: '#9A3B2E',
  shadow: '#1C1F26',

  hero: '#E2E7F3',
  heroText: '#1C1F26',
  heroTextSecondary: '#2F456E',
  heroAction: '#031536',
  heroActionText: '#FBFAF7',

  caseFrame: '#6B5A48',
  caseFrameLight: '#86735E',
  caseFrameDark: '#524436',
  caseBack: '#0A2045',
  caseBackDeep: '#031536',
  caseShelf: '#5E4F40',
  bulb: '#FFE3A8',
  dust: '#E2E1DA',

  brand: '#031536',
  brandSoft: '#E2E7F3',
  brandMuted: '#7B8BB3',
};

// Midnight navy: the ink theme after dark. A near-black navy room, a pale
// periwinkle button with squid's-ink lettering, champagne for the fittings.
const inkNight: Theme['colors'] = {
  background: '#020C1C',
  surface: '#081A33',
  highlight: '#0A2853',
  surfacePressed: '#0F2445',
  border: '#1B2F52',
  borderStrong: '#2F456E',

  text: '#E6EAF4',
  textSecondary: '#A6B4D8',
  textMuted: '#7B8BB3',
  textOnAccent: '#031536',

  accent: '#A6B4D8',
  accentPressed: '#8E9EC8',
  placeholder: '#54668D',

  danger: '#E08A74',
  shadow: '#000000',

  hero: '#0A2853',
  heroText: '#E6EAF4',
  heroTextSecondary: '#A6B4D8',
  heroAction: '#A6B4D8',
  heroActionText: '#031536',

  caseFrame: '#3A3529',
  caseFrameLight: '#4A4434',
  caseFrameDark: '#2A261D',
  caseBack: '#030A16',
  caseBackDeep: '#01060E',
  caseShelf: '#312C22',
  bulb: '#FFD488',
  dust: '#4A5670',

  brand: '#0A2853',
  brandSoft: '#A6B4D8',
  brandMuted: '#7B8BB3',
};

// Black: the dark mode people know from their phone's own apps. A pure
// black screen, neutral grey cards with no tint, white lettering and white
// buttons with black text; colour is left to the covers.
const black: Theme['colors'] = {
  background: '#000000',
  surface: '#1C1C1E',
  highlight: '#2C2C2E',
  surfacePressed: '#2C2C2E',
  border: '#38383A',
  borderStrong: '#545458',

  text: '#F5F5F7',
  textSecondary: '#AEAEB2',
  textMuted: '#8E8E93',
  textOnAccent: '#000000',

  accent: '#F5F5F7',
  accentPressed: '#D1D1D6',
  placeholder: '#636366',

  danger: '#FF453A',
  shadow: '#000000',

  hero: '#1C1C1E',
  heroText: '#F5F5F7',
  heroTextSecondary: '#AEAEB2',
  heroAction: '#F5F5F7',
  heroActionText: '#000000',

  caseFrame: '#2E2B29',
  caseFrameLight: '#3A3633',
  caseFrameDark: '#211F1D',
  caseBack: '#0B0B0B',
  caseBackDeep: '#050505',
  caseShelf: '#2A2725',
  bulb: '#FFD488',
  dust: '#48484A',

  brand: '#2C2C2E',
  brandSoft: '#E5E5EA',
  brandMuted: '#8E8E93',
};

// Burgundy: leather-bound classics. Oxblood, with dusty rose.
const burgundy: Theme['colors'] = {
  background: '#F6EFEB',
  surface: '#FCF8F6',
  highlight: '#EBD3CD',
  surfacePressed: '#EBDEDA',
  border: '#EBDEDA',
  borderStrong: '#C9AAA5',

  text: '#2B1A1E',
  textSecondary: '#704852',
  textMuted: '#96787D',
  textOnAccent: '#FCF8F6',

  accent: '#7A2632',
  accentPressed: '#5F1C26',
  placeholder: '#C9AAA5',

  danger: '#9A3B2E',
  shadow: '#2B1A1E',

  hero: '#EBD3CD',
  heroText: '#2B1A1E',
  heroTextSecondary: '#7A2632',
  heroAction: '#7A2632',
  heroActionText: '#FCF8F6',

  caseFrame: '#8A5E52',
  caseFrameLight: '#A37767',
  caseFrameDark: '#6C463D',
  caseBack: '#3A2226',
  caseBackDeep: '#2C191C',
  caseShelf: '#7A5246',
  bulb: '#FFE3A8',
  dust: '#EDE2DE',

  brand: '#7A2632',
  brandSoft: '#EBD3CD',
  brandMuted: '#C98F8F',
};

export const themes = {
  paper: { dark: false, colors: paper },
  ink: { dark: false, colors: ink },
  burgundy: { dark: false, colors: burgundy },
  night: { dark: true, colors: night },
  inkNight: { dark: true, colors: inkNight },
  black: { dark: true, colors: black },
} satisfies Record<string, Theme>;

export const themeLabel: Record<keyof typeof themes, string> = localized((strings) => strings.themes);

// Each theme's own colour, for its swatch in settings.
export function themeSwatch(name: keyof typeof themes): string {
  return themes[name].colors.accent;
}

export type ThemeName = keyof typeof themes;
export const themeNames = Object.keys(themes) as ThemeName[];

// What a fresh install opens with, before the reader picks one in settings.
const DEFAULT_THEME: ThemeName = 'ink';

// Kept on the device: it is read before any screen draws.
const KEY = 'bookish.theme';

function savedTheme(): ThemeName {
  try {
    const saved = localStorage.getItem(KEY);
    return saved && saved in themes ? (saved as ThemeName) : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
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
