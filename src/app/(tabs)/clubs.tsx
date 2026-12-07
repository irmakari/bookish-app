import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { PageHeader, Screen } from '@/components/ui';
import { ClubList } from '@/features/club/ClubList';
import { listenToClubChats, refreshClubs } from '@/features/club/clubStore';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// The reader's book clubs.
export default function ClubsScreen() {
  // Read again each time the tab comes into view (not on every render), and
  // keep the unread counts live while it is in view.
  useFocusEffect(
    useCallback(() => {
      refreshClubs();
      return listenToClubChats();
    }, []),
  );

  return (
    <Screen scroll contentStyle={styles.content} onRefresh={refreshClubs}>
      <PageHeader eyebrow={t().clubs.eyebrow} title={t().clubs.title} />
      <ClubList />
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
}));
