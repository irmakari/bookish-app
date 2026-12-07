import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, Button, confirm, Icon, showToast, Text } from '@/components/ui';
import { dayLabel } from '@/features/library/DayPicker';
import { successFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

import { acceptInvite, amountOf, type ChallengeInvite, declineInvite } from './challengeStore';

const AVATAR = 36;

// A friend asked the reader in: who asked, what it counts and when, join
// or let go. On the profile's challenge card and on the invites page a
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
      showToast(message.includes('full') ? words.full : message.includes('over') ? words.ended : words.joinFailed);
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
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
      >
        {/* A ring in the card's own paper, so the avatar's circle shows on
            the invite, which is the avatar's colour. */}
        <View style={styles.ring}>
          <Avatar uri={invite.from.avatarUri} name={invite.from.name} size={AVATAR} />
        </View>
        <View style={styles.words}>
          <Text variant="small" color="textSecondary">
            <Text variant="small">{invite.from.name}</Text>
            {words.invitedYou}
          </Text>
          <Text variant="bodyStrong" numberOfLines={2}>
            {invite.title}
          </Text>
          <Text variant="caption" color="textSecondary">
            {amountOf(invite.kind, invite.target)} · {words.people(invite.members)}
          </Text>
          <Text variant="caption" color="textSecondary">
            {dayLabel(invite.startsOn)} – {dayLabel(invite.endsOn)}
          </Text>
        </View>
        <Icon name="chevronRight" size={16} color="textMuted" />
      </Pressable>
      <View style={styles.actions}>
        <Button size="sm" label={words.join} onPress={join} loading={busy} disabled={busy} />
        <Button variant="quiet" size="sm" label={words.decline} onPress={pass} disabled={busy} />
      </View>
    </View>
  );
}

const styles = themed(() => ({
  invite: {
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.highlight,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  ring: {
    padding: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  words: {
    flex: 1,
    gap: 2,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    // Under the words, not under the avatar.
    marginLeft: AVATAR + 4 + spacing.md,
  },
}));
