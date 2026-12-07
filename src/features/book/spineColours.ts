import { isDarkColor } from '@/theme';

// The colours a reader can give a spine: when adding a book by hand, and
// later for any book on their shelf.
export const spineColours = ['#8E2F2A', '#2E4A3B', '#1F2A36', '#C8A15A', '#5E8C8A', '#B5485D', '#3A2E4F', '#D9822B', '#E8E4DA', '#7D5A3C'];

// The ink that reads on a colour: light on dark, dark on light.
export const inkFor = (colour: string) => (isDarkColor(colour) ? '#F4EDE2' : '#2A1F1A');
