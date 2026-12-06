import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { ASK_AFTER, useMySitting } from './roomStore';

// A reader who sat down in a reading room and put the phone away may have
// stopped reading long ago. Two hours after they last said they were
// reading, the phone asks; tapping it opens the room, which asks again with
// buttons. Without an answer for half an hour the server counts the sitting
// as ended when the question came (see the okuma_odasi migration).

export const STILL_READING_ID = 'still-reading';

const native = Platform.OS === 'ios' || Platform.OS === 'android';

export function useStillReadingReminder() {
  const mine = useMySitting();
  const clubId = mine?.clubId;
  const confirmedAt = mine?.confirmedAt;
  useEffect(() => {
    if (!native) return;
    let cancelled = false;
    (async () => {
      await Notifications.cancelScheduledNotificationAsync(STILL_READING_ID).catch(() => undefined);
      if (cancelled || !clubId || !confirmedAt) return;
      const at = new Date(confirmedAt + ASK_AFTER);
      if (at.getTime() <= Date.now()) return;
      if (!(await Notifications.getPermissionsAsync()).granted || cancelled) return;
      await Notifications.scheduleNotificationAsync({
        identifier: STILL_READING_ID,
        content: {
          title: 'Hâlâ okuyor musun?',
          body: 'İki saattir okuma odasındasın. Okuyorsan dokun; yarım saat içinde dönmezsen kalkmış sayılırsın.',
          sound: 'default',
          data: { path: `/club/${clubId}/room` },
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
      });
    })().catch((error: Error) => console.info('Still-reading question not set', error.message));
    return () => {
      cancelled = true;
    };
  }, [clubId, confirmedAt]);
}
