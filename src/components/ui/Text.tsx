import { Text as RNText, type TextProps as RNTextProps, StyleSheet, type TextStyle } from 'react-native';

import { upperTr } from '@/lib/turkish';
import { colors, typography, type ColorName, type TextVariant } from '@/theme';

export type TextProps = RNTextProps & {
  variant?: TextVariant;
  color?: ColorName;
  align?: 'left' | 'center' | 'right';
};

// Capitals are written out in Turkish rather than left to textTransform,
// which would turn "bir" into "BIR".
const NO_TRANSFORM = { textTransform: 'none' } as const;

export function Text({ variant = 'body', color = 'text', align, style, children, ...rest }: TextProps) {
  const flat: TextStyle = StyleSheet.flatten([typography[variant], style]) ?? {};
  const upper = flat.textTransform === 'uppercase';
  return (
    <RNText
      maxFontSizeMultiplier={1.4}
      {...rest}
      style={[typography[variant], { color: colors[color] }, align && { textAlign: align }, style, upper && NO_TRANSFORM]}
    >
      {upper ? upperTr(children) : children}
    </RNText>
  );
}

// A plain React Native text in capitals, for pages that style their own text.
export function UpperText({ children, ...rest }: RNTextProps) {
  return <RNText {...rest}>{upperTr(children)}</RNText>;
}
