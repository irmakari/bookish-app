import { router } from 'expo-router';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Text } from '@/components/ui';
import { ShelfScene } from '@/features/onboarding/StoryScenes';
import { colors, contentColumn, fonts, spacing, themed } from '@/theme';

// The first thing a signed-out reader sees: the bookcase, one line about the
// app, and the way in. New readers are led to make an account; those who
// already have one have a quieter way to the sign-in form.
export default function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.root}>
      <View style={[contentColumn, styles.content]}>
        <Text style={styles.brand}>bookish</Text>

        <View style={styles.middle}>
          <ShelfScene />
          <Animated.View entering={FadeIn.delay(250).duration(500)} style={styles.copy}>
            <Text variant="display" align="center" accessibilityRole="header">
              Okuduğun her kitap rafında
            </Text>
            <Text color="textSecondary" align="center">
              Rafını kur, okurken not al, arkadaşlarınla birlikte oku.
            </Text>
          </Animated.View>
        </View>

        <View style={styles.actions}>
          <Button label="Hesap oluştur" onPress={() => router.push('/sign-up')} />
          <Button variant="quiet" label="Zaten hesabım var" onPress={() => router.push('/sign-in')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  brand: {
    fontFamily: fonts.handStrong,
    fontSize: 30,
    lineHeight: 36,
    color: colors.accent,
  },
  middle: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xxl,
  },
  copy: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.xs,
  },
}));
