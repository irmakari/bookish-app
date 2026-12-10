import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { confirm, Icon, showToast, Text } from '@/components/ui';
import { tapFeedback } from '@/lib/haptics';
import { t } from '@/i18n';
import { colors, radii, spacing, themed } from '@/theme';

import { clubById, useClubs } from './clubStore';
import { leaveRoom, secondsRead, useMySitting } from './roomStore';

// While the reader is sitting in a club's reading room, a small pill over
// the tab bar says so, with the time read: a sitting carries on when the
// reader leaves the room, and is easy to forget. Tapping it goes back to
// the room; "Bitir" gets up from here.
export function ReadingPill() {
  const mine = useMySitting();
  const clubs = useClubs();
  const [now, setNow] = useState(() => Date.now());

  // Minutes are shown, so twice a minute is plenty.
  useEffect(() => {
    if (!mine) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [mine]);

  if (!mine) return null;
  const words = t().room;
  const club = clubById(mine.clubId, clubs)?.name ?? '';
  const minutes = Math.floor(secondsRead(mine, now) / 60);
  const onBreak = mine.pausedAt !== null;

  const finish = async () => {
    tapFeedback();
    if (!(await confirm(words.finishTitle, words.finishBody(words.time(minutes)), words.finish, false))) return;
    const read = await leaveRoom();
    if (read === null) showToast(words.leaveFailed);
    else showToast(read ? words.readMinutes(read) : words.stoodUp);
  };

  return (
    <View style={styles.pill}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${onBreak ? words.pillBreak : words.pillReading}, ${club}, ${words.time(minutes)}`}
        accessibilityHint={words.pillOpen}
        onPress={() => {
          tapFeedback();
          router.push({ pathname: '/club/[id]/room', params: { id: mine.clubId } });
        }}
        style={({ pressed }) => [styles.open, pressed && styles.pressed]}
      >
        <View style={[styles.dot, onBreak && styles.dotBreak]} />
        <View style={styles.words}>
          <Text variant="label" color="textOnAccent" numberOfLines={1}>
            {onBreak ? words.pillBreak : words.pillReading}
          </Text>
          {club ? (
            <Text variant="caption" color="textOnAccent" numberOfLines={1} style={styles.soft}>
              {club}
            </Text>
          ) : null}
        </View>
        <Text variant="label" color="textOnAccent" style={styles.soft}>
          {words.time(minutes)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={words.finish}
        onPress={finish}
        hitSlop={6}
        style={({ pressed }) => [styles.finish, pressed && styles.pressed]}
      >
        <Icon name="check" size={14} color="accent" strokeWidth={2.2} />
        <Text variant="label" color="accent">
          {words.finish}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = themed(() => ({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  open: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  // A small lit lamp: warm while reading, grey on a break.
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F4B544',
  },
  dotBreak: {
    backgroundColor: colors.placeholder,
  },
  words: {
    flex: 1,
  },
  soft: {
    opacity: 0.75,
  },
  finish: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.textOnAccent,
  },
}));
