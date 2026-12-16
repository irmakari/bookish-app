import { useFonts } from 'expo-font';
import * as Linking from 'expo-linking';
import { type ErrorBoundaryProps, type Href, router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Fragment, useEffect, useRef } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { Button, ConfirmHost, Text, ToastHost } from '@/components/ui';
import { useMarkSeen } from '@/features/admin/adminApi';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { keepInvite, takeInvite } from '@/features/auth/pendingInvite';
import { BookOpenHost } from '@/features/book/BookOpenHost';
import { useServerProfile } from '@/features/profile/profileStore';
// Registers the reader's library over the catalogue before any screen reads it.
import { useLibrarySync } from '@/features/library/libraryStore';
import { usePuzzleDaysSync } from '@/features/hobby/puzzleStore';
import { useSocialSync } from '@/features/feed/feedStore';
import { useClubSync } from '@/features/club/clubStore';
import { useChallengeSync } from '@/features/challenges/challengeStore';
import { useListSync } from '@/features/lists/listStore';
import { useWishlistSync } from '@/features/wishlist/wishlistStore';
import { usePaintingSync } from '@/features/year/paintingChoice';
import { useWidgetSync } from '@/features/widget/widgetSync';
import { useInboxSync } from '@/features/notifications/inboxStore';
import { usePushRegistration, usePushTaps } from '@/features/notifications/push';
import { useAvatarSync } from '@/features/avatar/avatar';
import { useMySittingSync } from '@/features/club/roomStore';
import { useStillReadingReminder } from '@/features/club/stillReading';
import { useReadingActivity } from '@/features/club/readingActivity';
import { useReminderSync } from '@/features/reminders/reminders';
import { useTheme } from '@/features/theme';
import { colors, fontAssets, isDarkTheme, spacing } from '@/theme';
import { t, useLanguage } from '@/i18n';

SplashScreen.preventAutoHideAsync();

// A page that throws while drawing shows this instead of a blank screen. Only
// what is on the device is used here: no sign-in, no network.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    console.warn('Page failed', error.message);
    // The splash may still be up if the very first page failed.
    SplashScreen.hideAsync();
  }, [error]);
  return (
    <View
      style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', padding: spacing.xl, gap: spacing.md }}
    >
      <Text variant="heading" align="center">
        {t().common.crashTitle}
      </Text>
      <Text color="textSecondary" align="center">
        {t().common.crashBody}
      </Text>
      {/* Trying again draws the app anew from its first page. */}
      <Button label={t().common.crashRetry} onPress={retry} />
    </View>
  );
}

// An invite link opened while signed out is kept and opened after sign-in
// (the signed-out side has no club or challenge pages to land on).
function usePendingInvite(signedIn: boolean, loading: boolean, ready: boolean) {
  const signedOut = useRef(false);
  useEffect(() => {
    signedOut.current = !loading && !signedIn;
  }, [loading, signedIn]);
  // The link the app was opened with, once it is known who is signed in
  // (while sign-in loads, the reader may well be signed in already). Asked
  // once: signing out later must not bring back an old link.
  const askedFirst = useRef(false);
  useEffect(() => {
    if (loading || askedFirst.current) return;
    askedFirst.current = true;
    if (!signedIn) Linking.getInitialURL().then(keepInvite, () => {});
  }, [loading, signedIn]);
  // Every link opened while the app runs, the same one twice included.
  useEffect(() => {
    const listener = Linking.addEventListener('url', ({ url }) => {
      if (signedOut.current) keepInvite(url);
    });
    return () => listener.remove();
  }, []);
  useEffect(() => {
    if (!ready || !signedIn) return;
    const path = takeInvite();
    // After the signed-in pages are in place.
    if (path) setTimeout(() => router.push(path as Href));
  }, [ready, signedIn]);
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootNavigator />
    </AuthProvider>
  );
}

function RootNavigator() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);
  const theme = useTheme();
  const language = useLanguage();
  const { session, loading } = useAuth();
  useServerProfile(session?.user.id ?? null);
  useLibrarySync(session?.user.id ?? null);
  usePuzzleDaysSync(session?.user.id ?? null);
  useSocialSync(session?.user.id ?? null);
  useClubSync(session?.user.id ?? null);
  useChallengeSync(session?.user.id ?? null);
  useListSync(session?.user.id ?? null);
  useWishlistSync(session?.user.id ?? null);
  usePaintingSync(session?.user.id ?? null);
  useMarkSeen(session?.user.id ?? null);
  // The splash stays until we know which side of sign-in to show.
  const ready = (fontsLoaded || !!fontError) && !loading;
  const signedIn = session !== null;
  // Not known while sign-in is still loading: the widget keeps what it has.
  useWidgetSync(loading ? null : signedIn);
  useReminderSync(signedIn && !loading);
  usePushRegistration(session?.user.id ?? null);
  useAvatarSync(session?.user.id ?? null);
  useMySittingSync(session?.user.id ?? null);
  useInboxSync(session?.user.id ?? null);
  useStillReadingReminder();
  useReadingActivity(loading ? null : signedIn);
  // Once the pages are there to open.
  usePushTaps(signedIn && ready);
  usePendingInvite(signedIn, loading, ready);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Styles and strings are read as screens draw, so a new theme or
          language redraws every screen. */}
      <Fragment key={`${theme}-${language}`}>
        <StatusBar style={isDarkTheme() ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            // Every page can be left with the iOS edge swipe, and the keyboard
            // goes down with the page instead of hanging over the one below.
            gestureEnabled: true,
            keyboardHandlingEnabled: true,
          }}
        >
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="(auth)" />
          </Stack.Protected>
          <Stack.Protected guard={signedIn}>
          <Stack.Screen name="(tabs)" />
          {/* Opened from the shelf, the book animates itself; the page just appears under it. */}
          <Stack.Screen
            name="book/[id]"
            options={({ route }) => {
              const fromShelf = (route.params as { from?: string } | undefined)?.from === 'shelf';
              // From the shelf the book closes itself on the way back, so the
              // system's edge swipe (which would skip that) is replaced by the
              // page's own edge swipe and by swiping the open book.
              return { animation: fromShelf ? 'none' : 'default', gestureEnabled: !fromShelf };
            }}
          />
          {/* A page, not a modal: books opened from the exhibition animate
              in the root overlay, which a native modal would cover. */}
          <Stack.Screen name="exhibit" options={{ animation: 'fade' }} />
          {/* Dragging the café sideways must not swipe the page away. */}
          <Stack.Screen name="club/[id]/room" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="avatar" />
          <Stack.Screen name="calendar" />
          <Stack.Screen name="painting" />
          <Stack.Screen name="board" />
          <Stack.Screen name="gallery" />
          <Stack.Screen name="stats" />
          <Stack.Screen name="wheel" />
          <Stack.Screen name="styleguide" />
          <Stack.Screen name="vitrin" />
          <Stack.Screen name="picks" />
          <Stack.Screen name="stamps" />
          <Stack.Screen name="inventory" />
          {/* The welcome story: full screen, left only through its own buttons. */}
          <Stack.Screen name="onboarding" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="ratings" />
          <Stack.Screen name="wishlist" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="friend/[id]" />
          <Stack.Screen name="compose" />
          <Stack.Screen name="post/[id]" />
          {/* Full-page moments fade in, but are ordinary pages underneath, so
              the edge swipe takes the reader back like everywhere else. */}
          <Stack.Screen name="session/[id]" options={{ animation: 'fade' }} />
          <Stack.Screen name="share/card" options={{ presentation: 'modal' }} />
          <Stack.Screen name="share/painting" options={{ presentation: 'modal' }} />
          <Stack.Screen name="postit" />
          <Stack.Screen name="add/search" />
          <Stack.Screen name="add/scan" />
          <Stack.Screen name="add/manual" />
          {/* Corners are dragged near the screen edge, so no edge swipe here. */}
          <Stack.Screen name="add/crop" options={{ gestureEnabled: false }} />
          <Stack.Screen name="add/quote" />
          <Stack.Screen name="settings/index" />
          <Stack.Screen name="settings/profile" />
          <Stack.Screen name="settings/blocked" />
          <Stack.Screen name="settings/unsaved" />
          <Stack.Screen name="settings/bookplate" />
          <Stack.Screen name="people" />
          <Stack.Screen name="club/new" />
          <Stack.Screen name="club/join" />
          <Stack.Screen name="club/[id]/index" />
          <Stack.Screen name="club/[id]/notes" />
          <Stack.Screen name="club/[id]/chat" />
          <Stack.Screen name="club/[id]/next" />
          <Stack.Screen name="journal/[id]" options={{ animation: 'fade' }} />
          <Stack.Screen name="wrapped" options={{ animation: 'fade' }} />
          <Stack.Screen name="admin" />
          {/* Every page of the signed-in side is named here: one left out
              would be reachable signed out, through a link. */}
          <Stack.Screen name="add/planner" />
          <Stack.Screen name="planner/[id]" />
          <Stack.Screen name="goal" />
          <Stack.Screen name="lists" />
          <Stack.Screen name="list/[id]" />
          <Stack.Screen name="list/new" />
          <Stack.Screen name="challenge/index" />
          <Stack.Screen name="challenge/[id]" />
          <Stack.Screen name="challenge/new" />
          <Stack.Screen name="challenge/join" />
          <Stack.Screen name="challenge/invite" />
          <Stack.Screen name="challenge/invites" />
          </Stack.Protected>
        </Stack>
        <BookOpenHost />
        <ToastHost />
        <ConfirmHost />
      </Fragment>
    </GestureHandlerRootView>
  );
}
