import { useState } from 'react';
import { View } from 'react-native';

import { Avatar, BackButton, Button, Card, confirm, PageHeader, Screen, Section, showToast, Text } from '@/components/ui';
import { dayLabel } from '@/features/library/DayPicker';
import { successFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { t } from '@/i18n';
import { colors, radii, spacing, themed } from '@/theme';

import {
  acceptInvite,
  amountOf,
  type ChallengeInvite,
  declineInvite,
  inviteStandings,
  kindLabel,
  refreshChallenges,
  useChallenges,
} from './challengeStore';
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
      showToast(message.includes('full') ? words.full : message.includes('over') ? words.ended : words.joinFailed);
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
      <PageHeader
        style={styles.header}
        eyebrow={kindLabel[invite.kind]}
        title={invite.title}
        subtitle={`${dayLabel(invite.startsOn)} – ${dayLabel(invite.endsOn)}`}
      />

      <Card style={styles.ask}>
        <View style={styles.from}>
          <Avatar uri={invite.from.avatarUri} name={invite.from.name} size={44} />
          <Text color="textSecondary" style={styles.fromText}>
            <Text variant="bodyStrong">{invite.from.name}</Text>
            {words.invitedYou}
          </Text>
        </View>
        <View style={styles.target}>
          <Text variant="eyebrow" color="textSecondary">
            {words.target}
          </Text>
          <Text variant="heading">{amountOf(invite.kind, invite.target)}</Text>
          <Text variant="small" color="textSecondary">
            {dayLabel(invite.startsOn)} – {dayLabel(invite.endsOn)} · {words.people(invite.members)}
          </Text>
        </View>
        <Button label={words.join} onPress={join} loading={busy} disabled={busy} />
        <Button variant="quiet" label={words.decline} onPress={pass} disabled={busy} />
      </Card>

      {rows.length ? (
        <Section title={words.whoIsIn} note={words.onlyNumbersShown}>
          <Card>
            <Standings rows={rows} kind={invite.kind} target={invite.target} />
          </Card>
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
  header: {
    marginTop: -spacing.md,
  },
  ask: {
    gap: spacing.md,
  },
  from: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  fromText: {
    flex: 1,
  },
  target: {
    gap: 2,
    padding: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.highlight,
  },
  hint: {
    paddingHorizontal: spacing.lg,
  },
}));
