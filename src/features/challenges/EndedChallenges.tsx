import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon, Section, Text } from '@/components/ui';
import { dayLabel } from '@/features/library/DayPicker';
import { spacing, themed } from '@/theme';

import { phaseOf, unitOf, useChallenges, valueOf } from './challengeStore';
import { locale, t } from '@/i18n';

// Finished challenges, newest first, for Stats: what the reader set out to
// do and how far they got.
export function EndedChallenges() {
  const state = useChallenges();
  const ended = state.challenges.filter((challenge) => phaseOf(challenge) === 'over');
  if (!ended.length) return null;
  return (
    <Section title={t().challenge.finished} note={`${ended.length}`}>
      <View style={styles.list}>
        {ended.map((challenge) => {
          const value = valueOf(challenge, state.userId ?? '', state);
          const made = value >= challenge.target;
          return (
            <Pressable
              key={challenge.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <Icon name={made ? 'check' : 'close'} size={18} color={made ? 'accent' : 'textMuted'} strokeWidth={2} />
              <View style={styles.text}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {challenge.title}
                </Text>
                <Text variant="caption" color="textSecondary">
                  {value.toLocaleString(locale())} / {challenge.target.toLocaleString(locale())} {unitOf(challenge.kind, challenge.target)} ·{' '}
                  {dayLabel(challenge.startsOn)} – {dayLabel(challenge.endsOn)}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Section>
  );
}

const styles = themed(() => ({
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  text: {
    flex: 1,
  },
}));
