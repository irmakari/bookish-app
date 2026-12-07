import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { BackButton, Button, Card, EmptyState, PageHeader, Screen, Section } from '@/components/ui';
import { ChallengeRow } from '@/features/challenges/ChallengeRow';
import { phaseOf, refreshChallenges, useChallenges, valueOf } from '@/features/challenges/challengeStore';
import { InviteCard } from '@/features/challenges/InviteCard';
import { useLibrary } from '@/features/library/libraryStore';
import { useToday } from '@/lib/today';
import { t } from '@/i18n';
import { colors, spacing, themed } from '@/theme';

// All of the reader's challenges, one under another: invites waiting for an
// answer, the ones running (soonest to end first) and the finished ones
// (latest first). Each opens its own page. The profile card opens this.
export default function ChallengesScreen() {
  useToday();
  useLibrary();
  const state = useChallenges();
  const words = t().challenge;

  useEffect(() => {
    refreshChallenges();
  }, []);

  const running = state.challenges
    .filter((challenge) => phaseOf(challenge) !== 'over')
    .sort((a, b) => a.endsOn.localeCompare(b.endsOn));
  const finished = state.challenges
    .filter((challenge) => phaseOf(challenge) === 'over')
    .sort((a, b) => b.endsOn.localeCompare(a.endsOn));
  const nothing = !state.invites.length && !state.challenges.length;

  return (
    <Screen scroll onRefresh={refreshChallenges} contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={words.cardKicker} title={words.cardTitle} />
      <View style={styles.actions}>
        <Button variant="secondary" size="sm" icon="plus" label={words.start} onPress={() => router.push('/challenge/new')} />
        <Button variant="quiet" size="sm" label={words.joinByCode} onPress={() => router.push('/challenge/join')} />
      </View>

      {state.invites.length ? (
        <Section title={words.invitesTitle}>
          <View style={styles.list}>
            {state.invites.map((invite) => (
              <InviteCard key={invite.challengeId} invite={invite} />
            ))}
          </View>
        </Section>
      ) : null}

      {running.length ? (
        <Section title={words.running}>
          <Card style={styles.list}>
            {running.map((challenge) => (
              <ChallengeRow key={challenge.id} challenge={challenge} value={valueOf(challenge, state.userId ?? '', state)} />
            ))}
          </Card>
        </Section>
      ) : null}

      {finished.length ? (
        <Section title={words.finished}>
          <Card style={styles.list}>
            {finished.map((challenge) => (
              <ChallengeRow key={challenge.id} challenge={challenge} value={valueOf(challenge, state.userId ?? '', state)} />
            ))}
          </Card>
        </Section>
      ) : null}

      {nothing ? (
        state.loaded ? (
          <EmptyState title={words.cardTitle} body={words.cardEmpty} />
        ) : (
          <ActivityIndicator color={colors.textSecondary} />
        )
      ) : null}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: -spacing.md,
  },
  list: {
    gap: spacing.md,
  },
}));
