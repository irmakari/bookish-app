import { router } from 'expo-router';

import { EmptyState, Screen } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// An address the app has no page for, such as an old or mistyped link.
export default function MissingScreen() {
  // Signed out, the shelf is not there to go back to: the welcome page is.
  const { session } = useAuth();
  return (
    <Screen contentStyle={styles.content}>
      <EmptyState
        title={t().common.missingTitle}
        body={t().common.missingBody}
        action={
          session
            ? { label: t().common.crashHome, onPress: () => router.replace('/') }
            : { label: t().common.back, onPress: () => router.replace('/welcome') }
        }
      />
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    flex: 1,
    justifyContent: 'center' as const,
    paddingBottom: spacing.xl,
  },
}));
