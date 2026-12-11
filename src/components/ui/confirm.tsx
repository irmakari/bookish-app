import { useEffect, useSyncExternalStore } from 'react';
import { BackHandler, Modal, Platform, Pressable, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { FullWindowOverlay } from 'react-native-screens';

import { colors, radii, spacing, themed } from '@/theme';

import { Button } from './Button';
import { Text } from './Text';
import { t } from '@/i18n';

type Question = {
  id: number;
  title: string;
  message: string;
  action: string;
  destructive: boolean;
  cancel?: string;
  resolve: (answer: boolean) => void;
};

// One question at a time, drawn by ConfirmHost at the app's root.
let current: Question | null = null;
const listeners = new Set<() => void>();

function set(next: Question | null) {
  current = next;
  listeners.forEach((listener) => listener());
}

function answer(value: boolean) {
  const question = current;
  if (!question) return;
  set(null);
  question.resolve(value);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Asks before something that cannot be undone, in the app's own card rather
// than the system dialog. Resolves true only when the action is chosen.
// `cancel` names the other button, where "Vazgeç" would not fit.
export function confirm(
  title: string,
  message: string,
  action: string,
  destructive = true,
  cancel?: string,
): Promise<boolean> {
  return new Promise((resolve) => {
    // A newer question replaces one still open; the old one counts as "no".
    current?.resolve(false);
    set({ id: Date.now(), title, message, action, destructive, cancel, resolve });
  });
}

export function ConfirmHost() {
  const question = useSyncExternalStore(subscribe, () => current);

  // Android's back closes it like "Vazgeç". (On iOS it sits in its own window.)
  useEffect(() => {
    if (!question || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      answer(false);
      return true;
    });
    return () => sub.remove();
  }, [question]);

  const card = question ? (
    <View style={styles.root}>
      <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(140)} style={styles.scrim}>
        <Pressable accessibilityLabel={t().common.cancel} style={styles.fill} onPress={() => answer(false)} />
      </Animated.View>
      <Animated.View
        key={question.id}
        entering={ZoomIn.duration(180).withInitialValues({ transform: [{ scale: 0.94 }] })}
        exiting={FadeOut.duration(120)}
        accessibilityViewIsModal
        accessibilityRole="alert"
        style={styles.card}
      >
        <View style={styles.text}>
          <Text variant="heading" align="center">
            {question.title}
          </Text>
          {question.message ? (
            <Text variant="small" color="textSecondary" align="center" numberOfLines={6}>
              {question.message}
            </Text>
          ) : null}
        </View>
        <View style={styles.actions}>
          <Button
            label={question.action}
            variant={question.destructive ? 'danger' : 'primary'}
            onPress={() => answer(true)}
          />
          <Button label={question.cancel ?? t().common.cancel} variant="secondary" onPress={() => answer(false)} />
        </View>
      </Animated.View>
    </View>
  ) : null;

  // On iOS this window sits above modal screens and sheets alike, as the toast does.
  if (Platform.OS === 'ios') return question ? <FullWindowOverlay>{card}</FullWindowOverlay> : null;
  // Elsewhere a transparent modal, so it also covers a sheet that is open.
  return (
    <Modal visible={!!question} transparent animationType="none" onRequestClose={() => answer(false)} statusBarTranslucent>
      {card}
    </Modal>
  );
}

const styles = themed(() => ({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.screen,
  },
  fill: {
    flex: 1,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(20,14,10,0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 360,
    gap: spacing.xl,
    padding: spacing.xl,
    borderRadius: radii.frame,
    backgroundColor: colors.background,
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  text: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
}));
