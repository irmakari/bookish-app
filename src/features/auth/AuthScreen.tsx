import { Link, type Href, router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton, Text } from '@/components/ui';
import { colors, contentColumn, fonts, sizes, spacing, themed } from '@/theme';

type AuthScreenProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  // The quiet line at the bottom that leads to the other auth screen.
  footer?: { prompt: string; action: string; href: Href };
};

export function AuthScreen({ title, subtitle, children, footer }: AuthScreenProps) {
  return (
    <SafeAreaView style={styles.root}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={[contentColumn, styles.content]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Back to the welcome screen, which these forms open from. */}
          <View style={styles.top}>
            {router.canGoBack() ? <BackButton /> : null}
            <Text style={styles.brand}>bookish</Text>
          </View>

          <View style={styles.intro}>
            <Text variant="display" accessibilityRole="header">
              {title}
            </Text>
            <Text color="textSecondary">{subtitle}</Text>
          </View>

          <View style={styles.form}>{children}</View>

          {footer ? (
            <View style={styles.footer}>
              <Text variant="small" color="textSecondary">
                {footer.prompt}
              </Text>
              <Link href={footer.href} replace style={styles.link}>
                <Text variant="small" style={styles.linkText}>
                  {footer.action}
                </Text>
              </Link>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flexGrow: 1,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  brand: {
    fontFamily: fonts.handStrong,
    fontSize: 30,
    lineHeight: 36,
    color: colors.accent,
  },
  intro: {
    marginTop: spacing.xxxl,
    gap: spacing.sm,
  },
  form: {
    marginTop: spacing.xxl,
    gap: spacing.lg,
  },
  footer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xxl,
  },
  link: {
    paddingVertical: (sizes.touch - 18) / 2,
    marginVertical: -(sizes.touch - 18) / 2,
  },
  linkText: {
    textDecorationLine: 'underline',
  },
}));
