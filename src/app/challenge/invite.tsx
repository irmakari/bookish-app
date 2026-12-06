import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { BackButton, Button, PageHeader, Screen, showToast, Text } from '@/components/ui';
import { FriendPicker, useChallengeFriends } from '@/features/challenges/FriendPicker';
import { challengeById, inviteFriends, useChallenges } from '@/features/challenges/challengeStore';
import { successFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { supabase } from '@/lib/supabase';
import { spacing, themed } from '@/theme';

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

  const taken: Record<string, string> = {};
  for (const friendId of asked) taken[friendId] = 'Davet edildi';
  for (const member of challenge.members) taken[member] = 'Zaten katıldı';

  const send = async () => {
    setSending(true);
    try {
      const count = await inviteFriends(challenge.id, chosen);
      successFeedback();
      showToast(count ? `${count} arkadaşına davet gitti` : 'Seçtiklerin zaten davetli');
      goBack();
    } catch (error) {
      console.warn('Invites not sent', (error as Error).message);
      showToast('Davetler gitmedi. Davet kodunu paylaşabilirsin.');
      setSending(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={challenge.title} title="Arkadaş davet et" />
      <FriendPicker friends={friends} selected={chosen} onChange={setChosen} taken={taken} />
      {friends.length ? (
        <Button
          label={chosen.length ? `${chosen.length} arkadaşa davet gönder` : 'Davet gönder'}
          onPress={send}
          loading={sending}
          disabled={!chosen.length || sending}
        />
      ) : (
        <Button variant="secondary" label="Davet kodunu paylaş" onPress={() => router.back()} />
      )}
      <Text variant="small" color="textSecondary" align="center">
        Davet ettiklerin profilinde görür, kabul ederse katılır. Yalnızca birbirinizi takip ettiğiniz arkadaşlar davet
        edilebilir.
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
