import * as Notifications from 'expo-notifications';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { monthNames, readOn, streakEndingOn } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { useProfile } from '@/features/profile/profileStore';
import { localIso } from '@/lib/dates';

// The reading reminder: a gentle nudge at the reader's chosen time, on days
// without reading yet. Made on the phone itself, no server involved: the
// next two weeks are laid out ahead each time the app is opened or the
// library changes, and a day already read is left out.

const TIME_KEY = 'bookish.reminderTime';
const DEFAULT_TIME = 21 * 60;
// How far ahead reminders are laid out. Opening the app at least once in
// that time keeps them going.
const DAYS_AHEAD = 14;

export const remindersSupported = Platform.OS === 'ios' || Platform.OS === 'android';
const supported = remindersSupported;

// A reminder that comes while the app is open is shown too. Without a
// handler the phone drops it silently, and a reader who has the app open
// at reminder time never sees it.
if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

// --- The time, kept on this phone ----------------------------------------

const listeners = new Set<() => void>();

function loadTime(): number {
  try {
    const saved = Number(localStorage.getItem(TIME_KEY));
    return Number.isFinite(saved) && saved > 0 ? saved : DEFAULT_TIME;
  } catch {
    return DEFAULT_TIME;
  }
}

let minutes = loadTime();

// Minutes after midnight.
export function useReminderTime(): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => minutes,
  );
}

export function setReminderTime(next: number) {
  minutes = ((next % 1440) + 1440) % 1440;
  try {
    localStorage.setItem(TIME_KEY, String(minutes));
  } catch {
    // Still set for this session.
  }
  listeners.forEach((listener) => listener());
}

export function timeLabel(value: number): string {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
}

// --- Permission ---------------------------------------------------------

// Asks once; afterwards iOS only answers with what the reader chose, so a
// refusal has to be undone in the phone's settings.
export async function allowReminders(): Promise<boolean> {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return asked.granted;
}

// --- Laying them out ----------------------------------------------------

const quiet = [
  'Bugün bir sayfa okumaya ne dersin?',
  'Kitabın seni bekliyor. Bir sayfa bile yeter.',
  'Çayını al, birkaç sayfa okuyalım mı?',
  'Bugünün sayfası hâlâ boş.',
];

function messageFor(day: Date, index: number, streak: number, alive: boolean) {
  // On the day the run of reading days can still be kept going.
  if (alive && streak > 0) {
    return {
      title: 'Mumun bekliyor',
      body: `${streak} günlük serin bugün sönmesin. Bir sayfa yeter.`,
    };
  }
  // Three days before the month ends, the month's painting.
  const last = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
  if (day.getDate() === last - 2) {
    return {
      title: `${monthNames[day.getMonth()]} tablon`,
      body: 'Ay bitmeden tabloya birkaç parça daha ekleyebilirsin.',
    };
  }
  return { title: 'Okuma vakti', body: quiet[index % quiet.length] };
}

let running: Promise<void> = Promise.resolve();

async function layOut(enabled: boolean, at: number) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!enabled) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const now = new Date();
  const today = localIso(now);
  const readToday = readOn(today);
  const streak = streakEndingOn(today);
  // The one day a reminder can speak of the run: today while it is still
  // unread, or tomorrow once today is read. A reminder on any later day
  // comes after a day without reading, when the candle is already out.
  const runDay = readToday ? 1 : 0;

  for (let index = 0; index < DAYS_AHEAD; index += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + index, Math.floor(at / 60), at % 60);
    if (day <= now) continue;
    if (index === 0 && readToday) continue;
    const message = messageFor(day, index, streak, index === runDay);
    await Notifications.scheduleNotificationAsync({
      content: { ...message, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: day },
    });
  }
}

function reschedule(enabled: boolean, at: number) {
  // One at a time, so two quick changes never lay out reminders twice.
  running = running.then(() => layOut(enabled, at)).catch((error: Error) => console.warn('Reminders not set', error.message));
}

// Keeps the reminders in step with the setting, the time and the reading.
export function useReminderSync(signedIn: boolean) {
  const library = useLibrary();
  const profile = useProfile();
  const at = useReminderTime();
  const enabled = signedIn && profile.notifications.reminders;

  useEffect(() => {
    if (!supported) return;
    const timer = setTimeout(() => reschedule(enabled, at), 600);
    return () => clearTimeout(timer);
  }, [enabled, at, library]);

  // Back in the app on another day: lay the next two weeks out again.
  useEffect(() => {
    if (!supported || !enabled) return;
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') reschedule(enabled, at);
    });
    return () => subscription.remove();
  }, [enabled, at]);
}
