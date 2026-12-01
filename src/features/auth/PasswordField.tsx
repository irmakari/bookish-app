import { forwardRef, useState, type ComponentProps } from 'react';
import { Pressable, type TextInput, View } from 'react-native';

import { Text, TextField } from '@/components/ui';
import { spacing } from '@/theme';

type Props = Omit<ComponentProps<typeof TextField>, 'secureTextEntry'>;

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
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Şifreyi gizle' : 'Şifreyi göster'}
        onPress={() => setVisible((current) => !current)}
        hitSlop={10}
        style={{ position: 'absolute', right: spacing.lg, top: props.label ? 38 : 16 }}
      >
        <Text variant="label" color="textSecondary">
          {visible ? 'Gizle' : 'Göster'}
        </Text>
      </Pressable>
    </View>
  );
});
