import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button, confirm, showToast } from '@/components/ui';
import { successFeedback } from '@/lib/haptics';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';
import { suspendedOr } from '@/features/safety/suspension';

import { acceptInvite, type ChallengeInvite, declineInvite } from './challengeStore';
import { InviteTicket } from './InviteTicket';

// A friend asked the reader in: the invite's ticket, then join or let go. On the profile's challenge card and on the invites page a
// notification opens. Tapping it opens the invite's own page, with who is in
// so far. Joining opens the challenge, in place of the current page with
// `replace` (the invites page has nothing left to show after it).
export function InviteCard({ invite, replace = false }: { invite: ChallengeInvite; replace?: boolean }) {
  const [busy, setBusy] = useState(false);
  const words = t().challenge;

  const join = async () => {
    setBusy(true);
    try {
      const id = await acceptInvite(invite.challengeId);
      successFeedback();
      const to = { pathname: '/challenge/[id]' as const, params: { id } };
      if (replace) router.replace(to);
      else router.push(to);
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
    declineInvite(invite.challengeId).catch(() => showToast(words.removeFailed));
  };

  return (
    <View style={styles.invite}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${invite.from.name}${words.invitedYou}: ${invite.title}`}
        onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: invite.challengeId } })}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <InviteTicket invite={invite} />
      </Pressable>
      <View style={styles.actions}>
        <Button size="sm" label={words.join} onPress={join} loading={busy} disabled={busy} style={styles.join} />
        <Button variant="quiet" size="sm" label={words.decline} onPress={pass} disabled={busy} />
      </View>
    </View>
  );
}

const styles = themed(() => ({
  invite: {
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  join: {
    flex: 1,
  },
}));
