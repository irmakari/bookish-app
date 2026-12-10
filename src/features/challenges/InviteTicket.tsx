import { View } from 'react-native';

import { Avatar, Text } from '@/components/ui';
import { dayLabel } from '@/features/library/DayPicker';
import { t } from '@/i18n';
import { colors, radii, spacing, themed } from '@/theme';

import { amountOf, type ChallengeInvite, inviteStandings, useChallenges } from './challengeStore';

const FACE = 24;
const NOTCH = 16;

// An invite as a ticket: who asked, the challenge and what it counts above
// a perforation; when it runs and who is in so far on the stub. On the
// invites list and on the invite's own page.
export function InviteTicket({ invite }: { invite: ChallengeInvite }) {
  const state = useChallenges();
  const words = t().challenge;
  const faces = inviteStandings(invite, state).slice(0, 3);

  return (
    <View style={styles.ticket}>
      <View style={styles.top}>
        <Avatar uri={invite.from.avatarUri} name={invite.from.name} size={44} />
        <Text variant="small" color="textSecondary" align="center">
          <Text variant="small">{invite.from.name}</Text>
          {words.invitedYou}
        </Text>
        <Text variant="heading" align="center" numberOfLines={2}>
          {invite.title}
        </Text>
        <View style={styles.goal}>
          <Text variant="label" color="textSecondary">
            {words.target}
          </Text>
          <Text variant="label">{amountOf(invite.kind, invite.target)}</Text>
        </View>
      </View>

      {/* The perforation, with a notch bitten out of each side. */}
      <View style={styles.tear}>
        <View style={[styles.notch, styles.notchLeft]} />
        {/* iOS draws no dashed border on one side only: the dashes by hand. */}
        <View style={styles.dashes}>
          {Array.from({ length: 48 }, (_, index) => (
            <View key={index} style={styles.dash} />
          ))}
        </View>
        <View style={[styles.notch, styles.notchRight]} />
      </View>

      <View style={styles.stub}>
        <Text variant="caption" color="textSecondary" style={styles.dates}>
          {dayLabel(invite.startsOn)} – {dayLabel(invite.endsOn)}
        </Text>
        <View style={styles.people}>
          {faces.length ? (
            <View style={styles.faces}>
              {faces.map((row, index) => (
                <View key={row.friend.id} style={[styles.face, index > 0 && styles.faceOver]}>
                  <Avatar uri={row.friend.avatarUri} name={row.friend.name} size={FACE} />
                </View>
              ))}
            </View>
          ) : null}
          <Text variant="caption" color="textSecondary">
            {words.people(invite.members)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = themed(() => ({
  ticket: {
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  top: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  goal: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
  },
  tear: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dashes: {
    flex: 1,
    flexDirection: 'row',
    gap: 5,
    overflow: 'hidden',
    marginHorizontal: spacing.xs,
  },
  dash: {
    width: 6,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: colors.borderStrong,
  },
  // The page's own colour, so the ticket looks bitten; the border is drawn
  // round the bite as well.
  notch: {
    width: NOTCH,
    height: NOTCH,
    borderRadius: NOTCH / 2,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  notchLeft: {
    marginLeft: -NOTCH / 2 - 1,
  },
  notchRight: {
    marginRight: -NOTCH / 2 - 1,
  },
  stub: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  dates: {
    flexShrink: 1,
  },
  people: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  faces: {
    flexDirection: 'row',
  },
  face: {
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  faceOver: {
    marginLeft: -8,
  },
}));
