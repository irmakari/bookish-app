import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, Button, Card, CardHeader, Icon, showToast, Text } from '@/components/ui';
import { dayLabel } from '@/features/library/DayPicker';
import { useLibrary } from '@/features/library/libraryStore';
import { successFeedback } from '@/lib/haptics';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';

import {
  acceptInvite,
  amountOf,
  type Challenge,
  type ChallengeInvite,
  daysLeft,
  declineInvite,
  phaseOf,
  unitOf,
  useChallenges,
  valueOf,
} from './challengeStore';
import { locale, t } from '@/i18n';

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
      <CardHeader kicker={t().challenge.cardKicker} title={t().challenge.cardTitle} />
      {state.invites.map((invite) => (
        <Invite key={invite.challengeId} invite={invite} />
      ))}
      {live.length ? (
        live.map((challenge) => <Row key={challenge.id} challenge={challenge} value={valueOf(challenge, state.userId ?? '', state)} />)
      ) : (
        <Text variant="small" color="textSecondary">
          {t().challenge.cardEmpty}
        </Text>
      )}
      <View style={styles.actions}>
        <Button variant="secondary" size="sm" icon="plus" label={t().challenge.start} onPress={() => router.push('/challenge/new')} />
        <Button variant="quiet" size="sm" label={t().challenge.joinByCode} onPress={() => router.push('/challenge/join')} />
      </View>
    </Card>
  );
}

// A friend asked the reader in: what it counts, who asked, join or let go.
function Invite({ invite }: { invite: ChallengeInvite }) {
  const [busy, setBusy] = useState(false);
  const join = async () => {
    setBusy(true);
    try {
      const id = await acceptInvite(invite.challengeId);
      successFeedback();
      router.push({ pathname: '/challenge/[id]', params: { id } });
    } catch (error) {
      const message = (error as Error).message;
      showToast(
        message.includes('full') ? t().challenge.full : message.includes('over') ? t().challenge.ended : t().challenge.joinFailed,
      );
      setBusy(false);
    }
  };
  const pass = () => declineInvite(invite.challengeId).catch(() => showToast(t().challenge.removeFailed));
  return (
    <View style={styles.invite}>
      <View style={styles.inviteHead}>
        <Avatar uri={invite.from.avatarUri} name={invite.from.name} size={32} />
        <Text variant="small" color="textSecondary" style={styles.title}>
          <Text variant="small">{invite.from.name}</Text>
          {t().challenge.invitedYou}
        </Text>
      </View>
      <Text variant="bodyStrong">{invite.title}</Text>
      <Text variant="caption" color="textSecondary">
        {amountOf(invite.kind, invite.target)} · {dayLabel(invite.startsOn)} – {dayLabel(invite.endsOn)} ·{' '}
        {t().challenge.people(invite.members)}
      </Text>
      <View style={styles.actions}>
        <Button size="sm" label={t().challenge.join} onPress={join} loading={busy} disabled={busy} />
        <Button variant="quiet" size="sm" label={t().challenge.notNow} onPress={pass} disabled={busy} />
      </View>
    </View>
  );
}

function Row({ challenge, value }: { challenge: Challenge; value: number }) {
  const share = Math.min(1, value / challenge.target);
  const phase = phaseOf(challenge);
  const left = daysLeft(challenge);
  const note =
    phase === 'upcoming'
      ? t().challenge.notStarted
      : value >= challenge.target
        ? t().challenge.completed
        : left === 1
          ? t().challenge.lastDay
          : t().challenge.daysLeft(left);
  const unit = unitOf(challenge.kind, challenge.target);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${challenge.title}, ${value} / ${challenge.target} ${unit}, ${note}`}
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
        {value.toLocaleString(locale())} / {challenge.target.toLocaleString(locale())} {unit} · {note}
        {challenge.members.length > 1 ? ` · ${t().challenge.people(challenge.members.length)}` : ''}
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
  invite: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.highlight,
  },
  inviteHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
}));
