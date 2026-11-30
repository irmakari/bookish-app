import { type ReactNode, useEffect } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useKeyboardVisible } from '@/lib/keyboard';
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

// How far, or how fast, the sheet must be pulled down to let it go.
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 900;

// A page that rises from the bottom over the current screen, for short
// tasks: picking a status, writing a note. Tapping above it, or pulling it
// down by its top, closes it.
export function Sheet({ visible, onClose, title, subtitle, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const drag = useSharedValue(0);

  // Each time it opens it starts in place, wherever the last pull left it.
  useEffect(() => {
    if (visible) drag.set(0);
  }, [visible, drag]);

  const pull = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((event) => {
      drag.set(Math.max(0, event.translationY));
    })
    .onEnd((event) => {
      if (event.translationY > DISMISS_DISTANCE || event.velocityY > DISMISS_VELOCITY) {
        scheduleOnRN(onClose);
      } else {
        drag.set(withSpring(0, { damping: 20, stiffness: 220 }));
      }
    });

  const follow = useAnimatedStyle(() => ({ transform: [{ translateY: drag.value }] }));

  // Above the keyboard the home indicator's room is not needed.
  const bottom = keyboard ? spacing.lg : Math.max(insets.bottom, spacing.lg) + spacing.sm;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <GestureHandlerRootView style={styles.fill}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
          <Pressable accessibilityLabel="Kapat" style={styles.scrim} onPress={onClose} />
          <Animated.View style={[styles.sheet, { paddingBottom: bottom }, follow]}>
            <GestureDetector gesture={pull}>
              <View style={styles.handle}>
                <View style={styles.grabber} />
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
              </View>
            </GestureDetector>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={[styles.content, !title && styles.contentUntitled]}
              bounces={false}
            >
              {children}
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = themed(() => ({
  fill: {
    flex: 1,
  },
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
  // The part to pull on: the grabber and the title.
  handle: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.sm,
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
  contentUntitled: {
    paddingTop: 0,
  },
  head: {
    gap: 2,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
}));
