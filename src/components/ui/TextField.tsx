import { forwardRef } from 'react';
import { TextInput, type TextInputProps, View } from 'react-native';

import { colors, fonts, radii, sizes, spacing, themed } from '@/theme';

import { Text } from './Text';

type TextFieldProps = TextInputProps & {
  label?: string;
  // A line under the field: a hint, or what is wrong.
  hint?: string;
  error?: boolean;
};

export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  { label, hint, error = false, multiline, style, ...rest },
  ref,
) {
  return (
    <View style={styles.root}>
      {label ? (
        <Text variant="label" color="textSecondary">
          {label}
        </Text>
      ) : null}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.placeholder}
        multiline={multiline}
        // A one-line field gets the system's clear button while typing.
        clearButtonMode={multiline || rest.keyboardType === 'number-pad' ? 'never' : 'while-editing'}
        {...rest}
        style={[styles.input, multiline && styles.multiline, error && styles.error, style]}
      />
      {hint ? (
        <Text variant="caption" color={error ? 'danger' : 'textMuted'}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const styles = themed(() => ({
  root: {
    gap: spacing.xs + 2,
  },
  input: {
    minHeight: sizes.control,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.text,
    outlineWidth: 0,
  },
  multiline: {
    minHeight: 120,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    textAlignVertical: 'top',
    lineHeight: 22,
  },
  error: {
    borderColor: colors.danger,
  },
}));
