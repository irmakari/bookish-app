import { type ReactNode, useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { useKeyboardVisible } from '@/lib/keyboard';
import { colors, radii, spacing, themed } from '@/theme';

import { Text } from './Text';
import { t } from '@/i18n';

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  // A short line under the title.
  subtitle?: string;
  // Once it has fully gone. Open the next sheet from here, not alongside
  // closing this one: iOS shows one at a time and drops the other.
  onHidden?: () => void;
  children: ReactNode;
};

// What comes after a sheet, held until it has gone. iOS shows one modal at
// a time: a second sheet, a photo picker or a modal screen opened while a
// sheet is still sliding away is refused, and the screen stops taking
// touches. `after` keeps the next step and `run`, given to the sheet's
// `onHidden`, does it once the sheet is out of sight.
export function useAfterSheet() {
  const next = useRef<(() => void) | null>(null);
  const after = useCallback((action: () => void) => {
    next.current = action;
  }, []);
  const run = useCallback(() => {
    const action = next.current;
    next.current = null;
    action?.();
  }, []);
  return { after, run };
}

// How far, or how fast, the sheet must be pulled down to let it go.
const DISMISS_DISTANCE = 110;
const DISMISS_VELOCITY = 900;

const OPEN = { duration: 320, easing: Easing.out(Easing.cubic) };
const CLOSE = { duration: 220, easing: Easing.in(Easing.cubic) };

// A page that rises from the bottom over the current screen, for short
// tasks: picking a status, writing a note. Tapping above it, or pulling it
// down by its top, closes it. The dimming behind it fades in where it is,
// while only the sheet itself rises.
export function Sheet({ visible, onClose, title, subtitle, onHidden, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const screen = useWindowDimensions();
  const drag = useSharedValue(0);
  // 0 out of sight, 1 fully up.
  const shown = useSharedValue(0);
  // Kept on screen after `visible` turns off, until it has slid away.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  // Elsewhere than iOS (where the modal says when it has gone) it has gone
  // once it is taken off the screen; counted, to tell `onHidden` after.
  const [wasMounted, setWasMounted] = useState(mounted);
  const [hidings, setHidings] = useState(0);
  if (mounted !== wasMounted) {
    setWasMounted(mounted);
    if (!mounted) setHidings(hidings + 1);
  }
  const hidden = useEffectEvent(() => onHidden?.());
  useEffect(() => {
    if (hidings > 0 && Platform.OS !== 'ios') hidden();
  }, [hidings]);

  useEffect(() => {
    if (visible) {
      // Each time it opens it starts in place, wherever the last pull left it.
      drag.set(0);
      shown.set(withTiming(1, OPEN));
    } else {
      shown.set(
        withTiming(0, CLOSE, (finished) => {
          if (finished) scheduleOnRN(setMounted, false);
        }),
      );
    }
  }, [visible, drag, shown]);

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

  const follow = useAnimatedStyle(() => ({
    transform: [{ translateY: drag.value + (1 - shown.value) * screen.height }],
  }));
  const dim = useAnimatedStyle(() => ({ opacity: shown.value }));

  // Above the keyboard the home indicator's room is not needed.
  const bottom = keyboard ? spacing.lg : Math.max(insets.bottom, spacing.lg) + spacing.sm;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      onRequestClose={onClose}
      onDismiss={Platform.OS === 'ios' ? onHidden : undefined}
      statusBarTranslucent
    >
      <GestureHandlerRootView style={styles.fill}>
        <Animated.View pointerEvents="none" style={[styles.scrim, dim]} />
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
          <Pressable accessibilityLabel={t().common.close} style={styles.tapOut} onPress={onClose} />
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
  // Above the sheet: a tap here closes it.
  tapOut: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
