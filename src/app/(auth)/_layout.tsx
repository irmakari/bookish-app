import { Stack } from 'expo-router';

import { colors } from '@/theme';

// Signed out, the app opens on the welcome screen; the forms sit on top of it,
// so going back from them returns there.
export const unstable_settings = {
  initialRouteName: 'welcome',
};

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'fade',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="welcome" />
      <Stack.Screen name="sign-in" options={{ animation: 'default' }} />
      <Stack.Screen name="sign-up" options={{ animation: 'default' }} />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
