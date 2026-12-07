import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Card, CardHeader, Icon, Text } from '@/components/ui';
import { t } from '@/i18n';
import { colors, radii, spacing, themed } from '@/theme';

import { phaseOf, useChallenges } from './challengeStore';

// The reader's challenges on their profile, in brief: how many are running
// and how many invites are waiting. However many there are, the card stays
// this size; tapping it opens all of them, one under another.
export function ChallengesCard() {
  const state = useChallenges();
  const words = t().challenge;
  const running = state.challenges.filter((challenge) => phaseOf(challenge) !== 'over').length;
  const invites = state.invites.length;
  const any = running > 0 || invites > 0 || state.challenges.length > 0;

  return (
    <Card style={styles.card} onPress={() => router.push('/challenge')} accessibilityLabel={words.cardTitle}>
      <CardHeader
        kicker={words.cardKicker}
        title={words.cardTitle}
        trailing={<Icon name="chevronRight" size={18} color="textMuted" />}
      />
      {invites ? (
        <View style={styles.invites}>
          <Icon name="bell" size={16} color="accent" />
          <Text variant="label" color="accent">
            {words.invitesWaiting(invites)}
          </Text>
        </View>
      ) : null}
      {running ? (
        <Text variant="small" color="textSecondary">
          {words.runningCount(running)}
        </Text>
      ) : !any ? (
        <Text variant="small" color="textSecondary">
          {words.cardEmpty}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button variant="secondary" size="sm" icon="plus" label={words.start} onPress={() => router.push('/challenge/new')} />
        <Button variant="quiet" size="sm" label={words.joinByCode} onPress={() => router.push('/challenge/join')} />
      </View>
    </Card>
  );
}

const styles = themed(() => ({
  card: {
    gap: spacing.md,
  },
  invites: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
}));
