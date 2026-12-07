import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { type Href, router } from 'expo-router';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

import { openPathFor } from './openPath';

// Push notifications from friends: invites, joins, club chat, post-its and
// shared notes. The database decides who gets what and writes it to an
// outbox; the send-push function delivers it (see the push_bildirimleri
// migration). Here the phone gives its address, asks for the outbox to be
// sent after the reader does something a friend should hear about, and
// opens the right page when a notification is tapped.
//
// Only a build with the push entitlement can get an address. In others the
// address is never found, `pushReady` stays false and the switches for
// these notifications stay hidden: nothing here changes how they work.

const native = Platform.OS === 'ios' || Platform.OS === 'android';
const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;

// --- Whether this phone can get push --------------------------------------

const listeners = new Set<() => void>();
let ready = false;
let token: string | null = null;

function setReady(next: boolean) {
  if (ready === next) return;
  ready = next;
  listeners.forEach((listener) => listener());
}

export function usePushReady(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => ready,
  );
}

// --- The phone's address --------------------------------------------------

async function register() {
  if (!native || !projectId) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  try {
    const next = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    const { error } = await supabase.rpc('register_push_token', { token: next, platform: Platform.OS });
    if (error) throw error;
    token = next;
    setReady(true);
  } catch (error) {
    // No push entitlement in this build, no network, or the database has no
    // push yet: nothing to do until next time.
    console.info('Push not set up', (error as Error).message);
  }
}

// Registers the phone for the signed-in reader, and again whenever the app
// comes back, in case permission was given in the phone's settings meanwhile.
export function usePushRegistration(userId: string | null) {
  useEffect(() => {
    if (!native || !userId) {
      setReady(false);
      return;
    }
    register();
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') register();
    });
    return () => subscription.remove();
  }, [userId]);
}

// Called once notifications are allowed from a switch, so the switches for
// friends' notifications appear without leaving the page.
export function registerForPush(): Promise<void> {
  return register();
}

// Before signing out: this phone stops getting the account's notifications.
export async function forgetPushToken() {
  if (!token) return;
  const forgotten = token;
  token = null;
  setReady(false);
  await supabase.from('push_tokens').delete().eq('token', forgotten).then(
    () => undefined,
    () => undefined,
  );
}

// --- Sending --------------------------------------------------------------

let timer: ReturnType<typeof setTimeout> | null = null;

// Asks the server to send what is waiting. A moment later, so the write
// that made it has landed, and once for a burst of writes.
export function flushPush() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    supabase.functions.invoke('send-push', { method: 'POST' }).then(
      ({ error }) => {
        if (error) console.info('Push not sent', error.message);
      },
      () => undefined,
    );
  }, 1500);
}

// --- Tapping a notification -----------------------------------------------

function open(response: Notifications.NotificationResponse | null) {
  const data = response?.notification.request.content.data;
  const path = openPathFor(data?.kind, data?.path);
  if (path) router.push(path as Href);
}

// Opens the page a tapped notification is about, also when the tap is what
// started the app.
export function usePushTaps(signedIn: boolean) {
  useEffect(() => {
    if (!native || !signedIn) return;
    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!response) return;
      Notifications.clearLastNotificationResponseAsync();
      // After the first page has settled.
      setTimeout(() => open(response), 300);
    });
    const subscription = Notifications.addNotificationResponseReceivedListener(open);
    return () => subscription.remove();
  }, [signedIn]);
}
