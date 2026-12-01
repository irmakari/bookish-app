import { Caveat_500Medium, Caveat_600SemiBold } from '@expo-google-fonts/caveat';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import {
  Fraunces_400Regular_Italic,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
} from '@expo-google-fonts/fraunces';
import type { TextStyle } from 'react-native';

// Passed to useFonts in the root layout. Keys double as fontFamily names.
export const fontAssets = {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
  Fraunces_400Regular_Italic,
  Fraunces_600SemiBold,
  Fraunces_700Bold,
  Caveat_500Medium,
  Caveat_600SemiBold,
};

// The interface is one upright sans, as in Coffea. Books get a voice of
// their own: a serif for titles and quotes, and a hand for dates written
// on polaroids and notes.
export const fonts = {
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansStrong: 'DMSans_600SemiBold',
  sansBold: 'DMSans_700Bold',
  serif: 'Fraunces_600SemiBold',
  serifBold: 'Fraunces_700Bold',
  serifItalic: 'Fraunces_400Regular_Italic',
  hand: 'Caveat_500Medium',
  handStrong: 'Caveat_600SemiBold',
} as const;

// Hierarchy comes from size, weight and tight tracking on the large sizes.
export const typography = {
  display: { fontFamily: fonts.sansBold, fontSize: 34, lineHeight: 40, letterSpacing: -1.1 },
  title: { fontFamily: fonts.sansBold, fontSize: 26, lineHeight: 32, letterSpacing: -0.7 },
  heading: { fontFamily: fonts.sansStrong, fontSize: 20, lineHeight: 26, letterSpacing: -0.3 },
  subheading: { fontFamily: fonts.sansStrong, fontSize: 17, lineHeight: 24, letterSpacing: -0.1 },
  body: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.sansMedium, fontSize: 16, lineHeight: 24 },
  small: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: fonts.sansMedium, fontSize: 13, lineHeight: 18 },
  button: { fontFamily: fonts.sansStrong, fontSize: 15, lineHeight: 20, letterSpacing: -0.1 },
  caption: { fontFamily: fonts.sansMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  eyebrow: {
    fontFamily: fonts.sansStrong,
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
  },
  // A book's own name, wherever it is shown large.
  bookTitle: { fontFamily: fonts.serifBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 },
  bookTitleSmall: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  quote: { fontFamily: fonts.serifItalic, fontSize: 19, lineHeight: 28 },
  // The handwriting leans right past its own box; the padding keeps the
  // last letter from being cut off.
  hand: { fontFamily: fonts.hand, fontSize: 20, lineHeight: 24, paddingRight: 4 },
} as const satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof typography;
