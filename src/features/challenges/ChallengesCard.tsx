import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button, Card, CardHeader, Icon, Text } from '@/components/ui';
import { useLibrary } from '@/features/library/libraryStore';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';

import { type Challenge, daysLeft, phaseOf, unitLabel, useChallenges, valueOf } from './challengeStore';

// The reader's challenges on their profile: the ones still running or about
// to start, each with how far the reader has got. Finished ones move to
// Stats.
export function ChallengesCard() {
  useToday();
  useLibrary();
  const state = useChallenges();
  const live = state.challenges
    .filter((challenge) => phaseOf(challenge) !== 'over')
    .sort((a, b) => a.endsOn.localeCompare(b.endsOn));

  return (
    <Card style={styles.card}>
      <CardHeader kicker="Kendine ya da arkadaşlarına" title="Meydan okumalar" />
      {live.length ? (
        live.map((challenge) => <Row key={challenge.id} challenge={challenge} value={valueOf(challenge, state.userId ?? '', state)} />)
      ) : (
        <Text variant="small" color="textSecondary">
          Bir hedef koy ve bir süre seç: “Bu ay 4 kitap”, “30 günün 20’sinde oku”, “Yıl sonuna kadar 5 klasik”. İstersen
          arkadaşlarını kodla çağır; birbirinizin yalnızca sayısını görürsünüz.
        </Text>
      )}
      <View style={styles.actions}>
        <Button variant="secondary" size="sm" icon="plus" label="Başlat" onPress={() => router.push('/challenge/new')} />
        <Button variant="quiet" size="sm" label="Kodla katıl" onPress={() => router.push('/challenge/join')} />
      </View>
    </Card>
  );
}

function Row({ challenge, value }: { challenge: Challenge; value: number }) {
  const share = Math.min(1, value / challenge.target);
  const phase = phaseOf(challenge);
  const left = daysLeft(challenge);
  const note =
    phase === 'upcoming'
      ? 'Henüz başlamadı'
      : value >= challenge.target
        ? 'Tamamladın'
        : left === 1
          ? 'Son gün'
          : `${left} gün kaldı`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${challenge.title}, ${value} / ${challenge.target} ${unitLabel[challenge.kind]}, ${note}`}
      onPress={() => router.push({ pathname: '/challenge/[id]', params: { id: challenge.id } })}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.rowHead}>
        <Text variant="bodyStrong" numberOfLines={1} style={styles.title}>
          {challenge.title}
        </Text>
        <Icon name="chevronRight" size={16} color="textMuted" />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${share * 100}%` }]} />
      </View>
      <Text variant="caption" color="textSecondary">
        {value.toLocaleString('tr-TR')} / {challenge.target.toLocaleString('tr-TR')} {unitLabel[challenge.kind]} · {note}
        {challenge.members.length > 1 ? ` · ${challenge.members.length} kişi` : ''}
      </Text>
    </Pressable>
  );
}

const styles = themed(() => ({
  card: {
    gap: spacing.md,
  },
  row: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
  },
  track: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
}));
