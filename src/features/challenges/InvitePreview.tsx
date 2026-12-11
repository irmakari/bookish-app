import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, Button, confirm, Screen, Section, showToast, Text } from '@/components/ui';
import { successFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { t } from '@/i18n';
import { suspendedOr } from '@/features/safety/suspension';
import { spacing, themed } from '@/theme';

import { acceptInvite, type ChallengeInvite, declineInvite, inviteStandings, refreshChallenges, useChallenges } from './challengeStore';
import { InviteTicket } from './InviteTicket';
import { Standings } from './Standings';

// A challenge the reader was asked into, before saying yes: who asked, what
// it counts and when, and who is in it so far with their numbers. The
// challenge page shows this in place of itself for an invite; once the
// reader joins, the store brings the challenge in and the page becomes the
// challenge, so joining needs no navigation.
export function InvitePreview({ invite }: { invite: ChallengeInvite }) {
  const state = useChallenges();
  const [busy, setBusy] = useState(false);
  const words = t().challenge;
  const rows = inviteStandings(invite, state);

  const join = async () => {
    setBusy(true);
    try {
      await acceptInvite(invite.challengeId);
      successFeedback();
      showToast(words.joined(invite.title));
    } catch (error) {
      const message = (error as Error).message;
      showToast(
        message.includes('full') ? words.full : message.includes('over') ? words.ended : suspendedOr({ message }, words.joinFailed),
      );
      setBusy(false);
    }
  };
  const pass = async () => {
    if (!(await confirm(words.declineTitle, words.declineMessage, words.decline))) return;
    setBusy(true);
    try {
      await declineInvite(invite.challengeId);
      goBack();
    } catch {
      showToast(words.removeFailed);
      setBusy(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content} onRefresh={refreshChallenges}>
      <BackButton />
      <View style={styles.ask}>
        <InviteTicket invite={invite} />
        <Button label={words.join} onPress={join} loading={busy} disabled={busy} />
        <Button variant="quiet" label={words.decline} onPress={pass} disabled={busy} />
      </View>

      {rows.length ? (
        <Section title={words.whoIsIn} note={words.onlyNumbersShown}>
          <Standings rows={rows} kind={invite.kind} target={invite.target} />
        </Section>
      ) : null}

      <Text variant="small" color="textSecondary" align="center" style={styles.hint}>
        {words.previewHint}
      </Text>
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  ask: {
    gap: spacing.md,
  },
  hint: {
    paddingHorizontal: spacing.lg,
  },
}));
