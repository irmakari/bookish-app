import { View } from 'react-native';

import { Avatar, Text } from '@/components/ui';
import type { Friend } from '@/data/feed';
import { t } from '@/i18n';
import { colors, radii, spacing, themed } from '@/theme';

import { amountOf, type ChallengeKind } from './challengeStore';

export type StandingRow = { friend: Friend; value: number; me?: boolean };

// Who is in a challenge, furthest first: a place, a face, a bar towards the
// target and the number. On the challenge page and on an invite's preview.
export function Standings({ rows, kind, target }: { rows: StandingRow[]; kind: ChallengeKind; target: number }) {
  return (
    <View style={styles.list}>
      {rows.map((row) => (
        <View key={row.friend.id} style={styles.member}>
          <Text variant="label" color="textSecondary" style={styles.rank}>
            {/* Level readers share a place. */}
            {rows.findIndex((other) => other.value === row.value) + 1}
          </Text>
          <Avatar uri={row.friend.avatarUri} name={row.friend.name} size={32} />
          <View style={styles.memberText}>
            <Text variant="bodyStrong" numberOfLines={1}>
              {row.me ? t().common.you : row.friend.name}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(1, row.value / target) * 100}%` }]} />
            </View>
          </View>
          <Text variant="label">{amountOf(kind, row.value)}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  list: {
    gap: spacing.sm,
  },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rank: {
    width: 16,
    textAlign: 'center',
  },
  memberText: {
    flex: 1,
    gap: 4,
  },
  track: {
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
}));
