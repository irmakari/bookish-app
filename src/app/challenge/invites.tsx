import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';

import { BackButton, EmptyState, PageHeader, Screen } from '@/components/ui';
import { InviteCard } from '@/features/challenges/InviteCard';
import { refreshChallenges, useChallenges } from '@/features/challenges/challengeStore';
import { t } from '@/i18n';
import { colors, spacing, themed } from '@/theme';

// The challenges friends have asked the reader into, still unanswered.
// Where an invite's notification opens, so the reader lands on the invite
// itself rather than somewhere down the profile; with one invite, on that
// invite's page.
export default function ChallengeInvitesScreen() {
  const state = useChallenges();
  const words = t().challenge;

  // Fresh from the account: the notification may be newer than the copy
  // kept on the phone.
  useEffect(() => {
    refreshChallenges();
  }, []);

  // A single invite opens straight onto its own page.
  const only = state.loaded && state.invites.length === 1 ? state.invites[0].challengeId : null;
  useEffect(() => {
    if (only) router.replace({ pathname: '/challenge/[id]', params: { id: only } });
  }, [only]);

  return (
    <Screen scroll onRefresh={refreshChallenges} contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={words.eyebrow} title={words.invitesTitle} />
      {state.invites.length ? (
        state.invites.map((invite) => <InviteCard key={invite.challengeId} invite={invite} replace />)
      ) : state.loaded ? (
        <EmptyState
          title={words.noInvites}
          body={words.noInvitesBody}
          action={{ label: words.cardTitle, onPress: () => router.replace('/challenge') }}
        />
      ) : (
        <ActivityIndicator color={colors.textSecondary} />
      )}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  header: {
    marginTop: -spacing.md,
  },
}));
