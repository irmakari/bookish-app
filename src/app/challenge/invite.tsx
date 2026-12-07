import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { BackButton, Button, PageHeader, Screen, showToast, Text } from '@/components/ui';
import { FriendPicker, useChallengeFriends } from '@/features/challenges/FriendPicker';
import { challengeById, inviteFriends, useChallenges } from '@/features/challenges/challengeStore';
import { shareInvite } from '@/features/challenges/shareInvite';
import { successFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Asks more friends into a running challenge, from its page.
export default function InviteToChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useChallenges();
  const challenge = challengeById(id, state);
  const friends = useChallengeFriends();
  const [chosen, setChosen] = useState<string[]>([]);
  const [asked, setAsked] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  // Who has been asked already; members can see that.
  useEffect(() => {
    supabase
      .from('challenge_invites')
      .select('invitee')
      .eq('challenge_id', id)
      .then(({ data }) => setAsked((data ?? []).map((row: { invitee: string }) => row.invitee)));
  }, [id]);

  if (!challenge) {
    return (
      <Screen>
        <BackButton />
      </Screen>
    );
  }

  const words = t().challenge;
  const taken: Record<string, string> = {};
  for (const friendId of asked) taken[friendId] = words.invited;
  for (const member of challenge.members) taken[member] = words.alreadyIn;

  const send = async () => {
    setSending(true);
    try {
      const count = await inviteFriends(challenge.id, chosen);
      successFeedback();
      showToast(count ? words.invitesSent(count) : words.alreadyInvited);
      goBack();
    } catch (error) {
      console.warn('Invites not sent', (error as Error).message);
      showToast(words.invitesFailed);
      setSending(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={challenge.title} title={words.inviteFriends} />
      <FriendPicker friends={friends} selected={chosen} onChange={setChosen} taken={taken} />
      {friends.length ? (
        <Button
          label={chosen.length ? words.sendInvitesTo(chosen.length) : words.sendInvites}
          onPress={send}
          loading={sending}
          disabled={!chosen.length || sending}
        />
      ) : (
        <Button variant="secondary" label={words.shareCode} onPress={() => shareInvite(challenge)} />
      )}
      <Text variant="small" color="textSecondary" align="center">
        {words.onlyMutual}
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
}));
