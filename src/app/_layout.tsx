import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ToastHost } from '@/components/ui';
import { BookOpenHost } from '@/features/book/BookOpenHost';
// Registers the reader's library over the catalogue before any screen reads it.
import '@/features/library/libraryStore';
import { useTheme } from '@/features/theme';
import { colors, fontAssets, isDarkTheme } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const theme = useTheme();
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Styles are read as screens draw, so a new theme redraws every screen. */}
      <Fragment key={theme}>
        <StatusBar style={isDarkTheme() ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(tabs)" />
          {/* Opened from the shelf, the book animates itself; the page just appears under it. */}
          <Stack.Screen
            name="book/[id]"
            options={({ route }) => {
              const fromShelf = (route.params as { from?: string } | undefined)?.from === 'shelf';
              // From the shelf the book closes itself on the way back, so the
              // system's edge swipe (which would skip that) is replaced by
              // swiping the open book.
              return { animation: fromShelf ? 'none' : 'default', gestureEnabled: !fromShelf };
            }}
          />
          <Stack.Screen name="add/index" options={{ presentation: 'modal' }} />
          <Stack.Screen name="calendar" />
          <Stack.Screen name="friend/[id]" />
          <Stack.Screen name="compose" options={{ presentation: 'modal' }} />
          <Stack.Screen name="post/[id]" />
          <Stack.Screen name="session/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="quote-card" options={{ presentation: 'modal' }} />
          <Stack.Screen name="add/search" />
          <Stack.Screen name="add/scan" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="add/manual" />
          <Stack.Screen name="add/quote" />
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/profile" />
          <Stack.Screen name="people" />
          <Stack.Screen name="journal/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="wrapped" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack>
        <BookOpenHost />
        <ToastHost />
      </Fragment>
    </GestureHandlerRootView>
  );
}
