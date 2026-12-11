import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { monthNames, readOn, streakEndingOn } from '@/data/readingLog';
import { bookById } from '@/data/books';
import { clubReminder } from '@/features/club/clubDates';
import { type Club, pageOf, useClubs } from '@/features/club/clubStore';
import { STILL_READING_ID } from '@/features/club/stillReading';
import { type Challenge, daysLeft, phaseOf, useChallenges, valueOf } from '@/features/challenges/challengeStore';
import { useLibrary } from '@/features/library/libraryStore';
import { useProfile } from '@/features/profile/profileStore';
import { localIso } from '@/lib/dates';
import { locale, t, useLanguage } from '@/i18n';

// Reminders made on the phone itself, no server involved, all at the
// reader's chosen time and at most one a day:
// - the reading reminder, on days without reading yet;
// - the candle, only on the day a run of reading days would go out;
// - challenges: the day one starts, three days before it ends and its last
//   day, while the target is not reached yet;
// - clubs: three days before the club's date for its book and that day,
//   while the reader has not finished it.
// The next two weeks are laid out ahead each time the app is opened or the
// reading or the challenges change.

const TIME_KEY = 'bookish.reminderTime';
const KINDS_KEY = 'bookish.reminderKinds';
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

// Which of the other reminders are on, kept on this phone. The reading
// reminder itself is an account setting (notify_reminders).
export type ReminderKinds = { candle: boolean; challenges: boolean; clubs: boolean };
const DEFAULT_KINDS: ReminderKinds = { candle: false, challenges: true, clubs: true };

function loadKinds(): ReminderKinds {
  try {
    const saved = localStorage.getItem(KINDS_KEY);
    return saved ? { ...DEFAULT_KINDS, ...(JSON.parse(saved) as Partial<ReminderKinds>) } : DEFAULT_KINDS;
  } catch {
    return DEFAULT_KINDS;
  }
}

let kinds = loadKinds();

export function useReminderKinds(): ReminderKinds {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => kinds,
  );
}

export function setReminderKind(kind: keyof ReminderKinds, on: boolean) {
  kinds = { ...kinds, [kind]: on };
  try {
    localStorage.setItem(KINDS_KEY, JSON.stringify(kinds));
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

function messageFor(day: Date, index: number, streak: number, alive: boolean) {
  const s = t().reminders;
  // On the day the run of reading days can still be kept going.
  if (alive && streak > 0) {
    return {
      title: s.candleTitle,
      body: s.candleBody(streak),
    };
  }
  // Three days before the month ends, the month's painting.
  const last = new Date(day.getFullYear(), day.getMonth() + 1, 0).getDate();
  if (day.getDate() === last - 2) {
    return {
      title: s.paintingTitle(monthNames[day.getMonth()]),
      body: s.paintingBody,
    };
  }
  return { title: s.readingTitle, body: s.quiet[index % s.quiet.length] };
}

type Message = { title: string; body: string };

// What a challenge has to say on a day, if anything: it starts, it ends in
// three days, or it is the last day. Counted as things stand now; the
// reminders are laid out again whenever the reading changes.
function challengeMessage(challenge: Challenge, iso: string, userId: string): { message: Message; urgent: boolean } | null {
  const value = valueOf(challenge, userId);
  if (value >= challenge.target) return null;
  const s = t().reminders;
  const count = challenge.target - value;
  const left = t().units[challenge.kind](count, count.toLocaleString(locale()));
  if (iso === challenge.startsOn && phaseOf(challenge, iso) === 'running') {
    return { message: { title: challenge.title, body: s.challengeStarts }, urgent: false };
  }
  if (iso === challenge.endsOn) {
    return { message: { title: s.challengeLastDayTitle(challenge.title), body: s.challengeLastDayBody(left) }, urgent: true };
  }
  if (daysLeft(challenge, iso) === 3) {
    return { message: { title: challenge.title, body: s.challengeThreeDays(left) }, urgent: false };
  }
  return null;
}

// A club's word for the day, with the reader's page as it stands now.
function clubMessage(club: Club, iso: string, userId: string) {
  const bookId = club.current?.bookId;
  const book = bookId ? bookById(bookId) : undefined;
  if (!bookId || !book) return null;
  return clubReminder(club, { title: book.title, pages: book.pages ?? 0 }, pageOf(userId, bookId), iso);
}

let running: Promise<void> = Promise.resolve();

type Plan = {
  daily: boolean;
  candle: boolean;
  challenges: Challenge[];
  clubs: Club[];
  userId: string | null;
  at: number;
};

async function layOut(plan: Plan) {
  // Everything scheduled here, but not the reading room's question.
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled
      .filter((each) => each.identifier !== STILL_READING_ID)
      .map((each) => Notifications.cancelScheduledNotificationAsync(each.identifier)),
  );
  if (!plan.daily && !plan.candle && !plan.challenges.length && !plan.clubs.length) return;
  if (!(await Notifications.getPermissionsAsync()).granted) return;

  const { at } = plan;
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
    const iso = localIso(day);
    const unread = !(index === 0 && readToday);

    // One a day, the most pressing first: a challenge's or a club's last
    // day, the candle, a challenge or club ending soon or a challenge
    // starting, then the plain nudge.
    const userId = plan.userId;
    const fromChallenges = userId
      ? [
          ...plan.challenges.map((challenge) => challengeMessage(challenge, iso, userId)),
          ...plan.clubs.map((club) => clubMessage(club, iso, userId)),
        ].filter((each) => !!each)
      : [];
    const urgent = fromChallenges.find((each) => each.urgent);
    const candleDay = index === runDay && streak > 0 && unread;
    let message: Message | null = null;
    if (urgent) message = urgent.message;
    else if (candleDay && (plan.candle || plan.daily)) message = messageFor(day, index, streak, true);
    else if (fromChallenges.length) message = fromChallenges[0].message;
    else if (plan.daily && unread) message = messageFor(day, index, streak, false);
    if (!message) continue;

    await Notifications.scheduleNotificationAsync({
      content: { ...message, sound: 'default' },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: day },
    });
  }
}

function reschedule(plan: Plan) {
  // One at a time, so two quick changes never lay out reminders twice.
  running = running.then(() => layOut(plan)).catch((error: Error) => console.warn('Reminders not set', error.message));
}

// Keeps the reminders in step with the settings, the time, the reading and
// the challenges.
export function useReminderSync(signedIn: boolean) {
  const library = useLibrary();
  const profile = useProfile();
  const at = useReminderTime();
  const chosen = useReminderKinds();
  const challengeState = useChallenges();
  const clubState = useClubs();
  // The texts are written when laid out, so a new language lays them out again.
  const language = useLanguage();
  const daily = signedIn && profile.notifications.reminders;
  const candle = signedIn && chosen.candle;
  const live = signedIn && chosen.challenges ? challengeState.challenges.filter((c) => phaseOf(c) !== 'over') : [];
  const today = localIso(new Date());
  const clubs = signedIn && chosen.clubs ? clubState.clubs.filter((club) => !!club.current?.endsOn && club.current.endsOn >= today) : [];
  const userId = challengeState.userId;

  const plan = useRef<Plan>({ daily, candle, challenges: live, clubs, userId, at });
  const challengeKey = live.map((c) => `${c.id}:${c.startsOn}:${c.endsOn}:${c.target}`).join(',');
  const clubKey = clubs.map((club) => `${club.id}:${club.current?.bookId}:${club.current?.endsOn}`).join(',');

  useEffect(() => {
    plan.current = { daily, candle, challenges: live, clubs, userId, at };
  });

  useEffect(() => {
    if (!supported) return;
    const timer = setTimeout(() => reschedule(plan.current), 600);
    return () => clearTimeout(timer);
  }, [daily, candle, at, library, challengeKey, clubKey, challengeState.picked, language]);

  // Back in the app on another day: lay the next two weeks out again.
  useEffect(() => {
    if (!supported) return;
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') reschedule(plan.current);
    });
    return () => subscription.remove();
  }, []);
}
