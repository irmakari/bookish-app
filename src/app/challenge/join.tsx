import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { BackButton, Button, Card, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import { amountOf, type ChallengePreview, joinChallenge, kindLabel, previewChallenge } from '@/features/challenges/challengeStore';
import { dayLabel } from '@/features/library/DayPicker';
import { todayIso } from '@/lib/dates';
import { successFeedback } from '@/lib/haptics';
import { inviteCodeFrom } from '@/lib/inviteCode';
import { colors, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Opened from an invite link (bookish://challenge/join?code=…) or from the
// profile, where the code is typed in.
export default function JoinChallengeScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState(inviteCodeFrom(params.code ?? ''));
  const clean = code.trim().toUpperCase();
  const [preview, setPreview] = useState<{ code: string; challenge: ChallengePreview | null } | null>(null);
  const [failed, setFailed] = useState(false);
  const [joining, setJoining] = useState(false);

  // Looks the challenge up once a whole code is there.
  useEffect(() => {
    if (clean.length !== 8) return;
    let current = true;
    previewChallenge(clean)
      .then((challenge) => {
        if (!current) return;
        setPreview({ code: clean, challenge });
        setFailed(false);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [clean]);

  const shown = preview?.code === clean ? preview : null;
  const challenge = shown?.challenge ?? null;
  const looking = clean.length === 8 && !shown && !failed;
  const over = !!challenge && challenge.endsOn < todayIso();
  const words = t().challenge;

  const join = async () => {
    if (!challenge) return;
    if (challenge.joined) {
      router.replace({ pathname: '/challenge/[id]', params: { id: challenge.id } });
      return;
    }
    setJoining(true);
    try {
      const id = await joinChallenge(clean);
      successFeedback();
      showToast(words.joined(challenge.title));
      router.replace({ pathname: '/challenge/[id]', params: { id } });
    } catch (error) {
      const message = (error as Error).message;
      showToast(
        message.includes('full')
          ? words.fullMax
          : message.includes('over')
            ? words.ended
            : words.joinFailed,
      );
      setJoining(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={words.eyebrow} title={words.joinWithCode} />

      <TextField
        label={words.inviteCode}
        value={code}
        onChangeText={(value) => {
          setCode(inviteCodeFrom(value));
          setFailed(false);
        }}
        placeholder={words.codePlaceholder}
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus={!params.code}
      />

      {looking ? <ActivityIndicator color={colors.textSecondary} /> : null}
      {failed ? (
        <Text variant="small" color="textSecondary">
          {words.unreachable}
        </Text>
      ) : null}
      {shown && !challenge ? (
        <Text variant="small" color="textSecondary">
          {words.noSuchCode}
        </Text>
      ) : null}

      {challenge ? (
        <Card style={styles.card}>
          <Text variant="eyebrow" color="textSecondary">
            {kindLabel[challenge.kind]}
          </Text>
          <Text variant="heading">{challenge.title}</Text>
          <Text color="textSecondary">
            {words.targetLine(amountOf(challenge.kind, challenge.target), dayLabel(challenge.startsOn), dayLabel(challenge.endsOn))}
          </Text>
          <Text variant="small" color="textSecondary">
            {words.readersOnlyNumbers(challenge.members)}
          </Text>
          <Button
            label={challenge.joined ? words.goToChallenge : over ? words.isOver : words.join}
            onPress={join}
            loading={joining}
            disabled={over && !challenge.joined}
          />
        </Card>
      ) : null}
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
  card: {
    gap: spacing.sm,
  },
}));
