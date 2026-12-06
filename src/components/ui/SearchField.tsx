import { Pressable, TextInput, type TextInputProps, View } from 'react-native';

import { colors, radii, sizes, spacing, themed, typography } from '@/theme';

import { Icon } from './Icon';
import { t } from '@/i18n';

type SearchFieldProps = Omit<TextInputProps, 'style' | 'value' | 'onChangeText'> & {
  value: string;
  onChangeText: (value: string) => void;
};

// The one search box: a pill with a glass on the left and, once something is
// typed, a cross to clear it.
export function SearchField({ value, onChangeText, placeholder, ...rest }: SearchFieldProps) {
  return (
    <View style={styles.field}>
      <Icon name="search" size={20} color="textMuted" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        returnKeyType="search"
        autoCorrect={false}
        {...rest}
        style={styles.input}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t().common.clearSearch} hitSlop={spacing.sm} onPress={() => onChangeText('')}>
          <Icon name="close" size={18} color="textMuted" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: sizes.control,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    height: '100%',
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: colors.text,
    // No focus ring on web; the pill itself is the field.
    outlineWidth: 0,
  },
}));
