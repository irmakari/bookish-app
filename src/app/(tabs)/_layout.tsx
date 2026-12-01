import { router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';

import { TabBar } from '@/components/navigation/TabBar';
import { hasSeenOnboarding } from '@/features/onboarding/onboardingSeen';
import { colors } from '@/theme';

export default function TabsLayout() {
  // The first time the app opens past sign-in, the welcome story plays once.
  useEffect(() => {
    if (!hasSeenOnboarding()) router.push('/onboarding');
  }, []);

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="feed" />
      <Tabs.Screen name="clubs" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
