import { Redirect, router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { View } from 'react-native';

import { QuickAddTip } from '@/components/navigation/QuickAddTip';
import { TabBar, useQuickAddOpen, useTabBarHeight } from '@/components/navigation/TabBar';
import { tabSlide } from '@/components/navigation/SwipePages';
import { ReadingPill } from '@/features/club/ReadingPill';
import { useIsAdmin } from '@/features/admin/adminApi';
import { hasSeenOnboarding } from '@/features/onboarding/onboardingSeen';
import { colors, contentColumn, spacing } from '@/theme';

export default function TabsLayout() {
  const admin = useIsAdmin();
  const barHeight = useTabBarHeight();
  const arcOpen = useQuickAddOpen();

  // The first time the app opens past sign-in, the welcome story plays once.
  // Admin accounts are not readers and skip it.
  useEffect(() => {
    if (admin === false && !hasSeenOnboarding()) router.push('/onboarding');
  }, [admin]);

  // An admin account opens on the admin screen, never on a shelf.
  if (admin) return <Redirect href="/admin" />;

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background }, ...tabSlide }}
      >
        <Tabs.Screen name="index" />
        <Tabs.Screen name="feed" />
        <Tabs.Screen name="add" />
        <Tabs.Screen name="clubs" />
        <Tabs.Screen name="profile" />
      </Tabs>
      {/* A sitting still open in a reading room, and the first-time tip on
          holding the add button, just above the bar. Both step aside while
          the quick-add arc dims the screen. */}
      {barHeight && !arcOpen ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: barHeight + spacing.sm }}>
          <View pointerEvents="box-none" style={[contentColumn, { gap: spacing.sm }]}>
            <ReadingPill />
            <QuickAddTip />
          </View>
        </View>
      ) : null}
    </View>
  );
}
