import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radii, spacing, themed } from '@/theme';

import { Text } from './Text';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  // A short line under the title.
  subtitle?: string;
  children: ReactNode;
};

// A page that rises from the bottom over the current screen, for short
// tasks: picking a status, writing a note. Tapping above it closes it.
export function Sheet({ visible, onClose, title, subtitle, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
        <Pressable accessibilityLabel="Kapat" style={styles.scrim} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.sm }]}>
          <View style={styles.grabber} />
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
            bounces={false}
          >
            {title ? (
              <View style={styles.head}>
                <Text variant="heading">{title}</Text>
                {subtitle ? (
                  <Text variant="small" color="textSecondary">
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            ) : null}
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(20,14,10,0.45)',
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: radii.frame,
    borderTopRightRadius: radii.frame,
    backgroundColor: colors.background,
    paddingTop: spacing.sm,
  },
  grabber: {
    alignSelf: 'center',
    width: 40,
    height: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.borderStrong,
    marginBottom: spacing.sm,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
  },
  head: {
    gap: 2,
  },
}));
