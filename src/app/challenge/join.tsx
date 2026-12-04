import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { BackButton, Button, Card, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import { type ChallengePreview, joinChallenge, kindLabel, previewChallenge, unitLabel } from '@/features/challenges/challengeStore';
import { dayLabel } from '@/features/library/DayPicker';
import { todayIso } from '@/lib/dates';
import { successFeedback } from '@/lib/haptics';
import { colors, spacing, themed } from '@/theme';

// Opened from an invite link (bookish://challenge/join?code=…) or from the
// profile, where the code is typed in.
export default function JoinChallengeScreen() {
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState((params.code ?? '').toUpperCase());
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
      showToast(`“${challenge.title}” meydan okumasına katıldın`);
      router.replace({ pathname: '/challenge/[id]', params: { id } });
    } catch (error) {
      const message = (error as Error).message;
      showToast(
        message.includes('full')
          ? 'Bu meydan okuma dolu (en çok 30 okur).'
          : message.includes('over')
            ? 'Bu meydan okuma bitmiş.'
            : 'Katılamadın. İnternetini kontrol et.',
      );
      setJoining(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow="Meydan okuma" title="Davet koduyla katıl" />

      <TextField
        label="Davet kodu"
        value={code}
        onChangeText={(value) => setCode(value.replace(/[^0-9a-zA-Z]/g, '').slice(0, 8).toUpperCase())}
        placeholder="8 karakter, ör. 4F7A1C2E"
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus={!params.code}
      />

      {looking ? <ActivityIndicator color={colors.textSecondary} /> : null}
      {failed ? (
        <Text variant="small" color="textSecondary">
          Meydan okumaya ulaşılamadı. İnternetini kontrol et.
        </Text>
      ) : null}
      {shown && !challenge ? (
        <Text variant="small" color="textSecondary">
          Bu kodla bir meydan okuma yok. Kodu bir daha kontrol et.
        </Text>
      ) : null}

      {challenge ? (
        <Card style={styles.card}>
          <Text variant="eyebrow" color="textSecondary">
            {kindLabel[challenge.kind]}
          </Text>
          <Text variant="heading">{challenge.title}</Text>
          <Text color="textSecondary">
            Hedef {challenge.target.toLocaleString('tr-TR')} {unitLabel[challenge.kind]} · {dayLabel(challenge.startsOn)} –{' '}
            {dayLabel(challenge.endsOn)}
          </Text>
          <Text variant="small" color="textSecondary">
            {challenge.members} okur. Katılanlar birbirinin yalnızca sayısını görür.
          </Text>
          <Button
            label={challenge.joined ? 'Meydan okumaya git' : over ? 'Bu meydan okuma bitti' : 'Katıl'}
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
