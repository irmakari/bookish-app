import { forwardRef, useId } from 'react';
import { InputAccessoryView, Keyboard, Platform, Pressable, TextInput, type TextInputProps, View } from 'react-native';

import { colors, fonts, radii, sizes, spacing, themed } from '@/theme';

import { Text } from './Text';
import { t } from '@/i18n';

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
  // iOS number pads have no return key, so nothing would put the keyboard
  // away. A thin bar above them carries a "Bitti" for that.
  const accessoryId = `field-${useId()}`;
  const needsDone =
    Platform.OS === 'ios' &&
    !multiline &&
    (rest.keyboardType === 'number-pad' || rest.keyboardType === 'decimal-pad' || rest.keyboardType === 'phone-pad');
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
        inputAccessoryViewID={needsDone ? accessoryId : undefined}
        accessibilityLabel={label}
        {...rest}
        style={[styles.input, multiline && styles.multiline, error && styles.error, style]}
      />
      {hint ? (
        <Text variant="caption" color={error ? 'danger' : 'textMuted'}>
          {hint}
        </Text>
      ) : null}
      {needsDone ? (
        <InputAccessoryView nativeID={accessoryId}>
          <View style={styles.accessory}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t().common.hideKeyboard}
              onPress={() => Keyboard.dismiss()}
              hitSlop={spacing.sm}
            >
              <Text variant="label" color="accent">
                {t().common.done}
              </Text>
            </Pressable>
          </View>
        </InputAccessoryView>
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
  accessory: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}));
