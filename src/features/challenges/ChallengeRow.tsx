import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { locale, t } from '@/i18n';
import { colors, radii, spacing, themed } from '@/theme';

import { type Challenge, daysLeft, phaseOf, unitOf } from './challengeStore';

// One challenge in the challenges list: its name, a bar towards the target,
// how far the reader has got and how long is left. Opens the challenge.
export function ChallengeRow({ challenge, value }: { challenge: Challenge; value: number }) {
  const share = Math.min(1, value / challenge.target);
  const phase = phaseOf(challenge);
  const left = daysLeft(challenge);
  const words = t().challenge;
  const note =
    phase === 'over'
      ? value >= challenge.target
        ? words.completed
        : words.over
      : phase === 'upcoming'
        ? words.notStarted
        : value >= challenge.target
          ? words.completed
          : left === 1
            ? words.lastDay
            : words.daysLeft(left);
  const unit = unitOf(challenge.kind, challenge.target);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${challenge.title}, ${value} / ${challenge.target} ${unit}, ${note}`}
      onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.head}>
        <Text variant="bodyStrong" numberOfLines={1} style={styles.title}>
          {challenge.title}
        </Text>
        <Icon name="chevronRight" size={16} color="textMuted" />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, phase === 'over' && styles.fillOver, { width: `${share * 100}%` }]} />
      </View>
      <Text variant="caption" color="textSecondary">
        {value.toLocaleString(locale())} / {challenge.target.toLocaleString(locale())} {unit} · {note}
        {challenge.members.length > 1 ? ` · ${words.people(challenge.members.length)}` : ''}
      </Text>
    </Pressable>
  );
}

const styles = themed(() => ({
  row: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
  },
  track: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  fillOver: {
    backgroundColor: colors.textMuted,
  },
}));
