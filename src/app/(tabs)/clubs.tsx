import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { SectionSlide, SwipePages } from '@/components/navigation/SwipePages';
import { PageHeader, Screen, Tabs } from '@/components/ui';
import { ClubList, type ClubView } from '@/features/club/ClubList';
import { listenToClubChats, refreshClubs, refreshOpenClubs } from '@/features/club/clubStore';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

const VIEWS: ClubView[] = ['mine', 'discover'];

// The reader's book clubs.
export default function ClubsScreen() {
  const [view, setView] = useState<ClubView>('mine');
  // Read again each time the tab comes into view (not on every render), and
  // keep the unread counts live while it is in view.
  useFocusEffect(
    useCallback(() => {
      refreshClubs();
      refreshOpenClubs();
      return listenToClubChats();
    }, []),
  );

  return (
    <SwipePages tab="clubs" pages={{ count: VIEWS.length, index: VIEWS.indexOf(view), onChange: (i) => setView(VIEWS[i] ?? 'mine') }}>
      <Screen scroll contentStyle={styles.content} onRefresh={() => Promise.all([refreshClubs(), refreshOpenClubs()])}>
        <PageHeader eyebrow={t().clubs.eyebrow} title={t().clubs.title} />
        <Tabs
          options={[
            { value: 'mine' as const, label: t().clubs.mine },
            { value: 'discover' as const, label: t().clubs.discover },
          ]}
          value={view}
          onChange={setView}
          style={styles.tabs}
        />
        <SectionSlide index={VIEWS.indexOf(view)}>{(at) => <ClubList view={VIEWS[at] ?? 'mine'} />}</SectionSlide>
      </Screen>
    </SwipePages>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  // Close under the title, as the page's own switch.
  tabs: {
    marginTop: -spacing.md,
  },
}));
