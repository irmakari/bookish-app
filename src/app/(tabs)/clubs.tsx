import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { PageHeader, Screen } from '@/components/ui';
import { ClubList } from '@/features/club/ClubList';
import { refreshClubs } from '@/features/club/clubStore';
import { spacing, themed } from '@/theme';

// The reader's book clubs.
export default function ClubsScreen() {
  // Read again each time the tab comes into view (not on every render).
  useFocusEffect(
    useCallback(() => {
      refreshClubs();
    }, []),
  );

  return (
    <Screen scroll contentStyle={styles.content} onRefresh={refreshClubs}>
      <PageHeader eyebrow="Birlikte okuyun" title="Kulüpler" />
      <ClubList />
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
}));
