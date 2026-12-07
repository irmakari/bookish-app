import { forwardRef, useState, type ComponentProps } from 'react';
import { Pressable, type TextInput, View } from 'react-native';

import { Text, TextField } from '@/components/ui';
import { spacing } from '@/theme';
import { t } from '@/i18n';

type Props = Omit<ComponentProps<typeof TextField>, 'secureTextEntry'>;

// Room for the widest of "Göster", "Gizle", "Show", "Hide" and its margin.
const TOGGLE_ROOM = 84;

// A password field that can be read back, so a typo does not end in a reset.
// Empty, it shows a row of dots, the way a typed password looks.
export const PasswordField = forwardRef<TextInput, Props>(function PasswordField(props, ref) {
  const [visible, setVisible] = useState(false);
  return (
    <View>
      <TextField
        ref={ref}
        autoCapitalize="none"
        autoCorrect={false}
        placeholder="••••••••"
        {...props}
        secureTextEntry={!visible}
        // The show / hide button sits at the right edge: the text stops
        // before it, and the system's clear button, which would sit on it,
        // is left out.
        clearButtonMode="never"
        style={[{ paddingRight: TOGGLE_ROOM }, props.style]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? t().auth.hidePassword : t().auth.showPassword}
        onPress={() => setVisible((current) => !current)}
        hitSlop={10}
        style={{ position: 'absolute', right: spacing.lg, top: props.label ? 38 : 16 }}
      >
        <Text variant="label" color="textSecondary">
          {visible ? t().auth.hide : t().auth.show}
        </Text>
      </Pressable>
    </View>
  );
});
