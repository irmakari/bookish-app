import { Redirect, router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';

import { TabBar } from '@/components/navigation/TabBar';
import { useIsAdmin } from '@/features/admin/adminApi';
import { hasSeenOnboarding } from '@/features/onboarding/onboardingSeen';
import { colors } from '@/theme';

export default function TabsLayout() {
  const admin = useIsAdmin();

  // The first time the app opens past sign-in, the welcome story plays once.
  // Admin accounts are not readers and skip it.
  useEffect(() => {
    if (admin === false && !hasSeenOnboarding()) router.push('/onboarding');
  }, [admin]);

  // An admin account opens on the admin screen, never on a shelf.
  if (admin) return <Redirect href="/admin" />;

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="feed" />
      <Tabs.Screen name="add" />
      <Tabs.Screen name="clubs" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
