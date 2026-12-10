import { View } from 'react-native';

import { Avatar, Text } from '@/components/ui';
import type { Friend } from '@/data/feed';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// "Irmak kulübe katıldı": a reader coming into the club or leaving it, as a
// small line in the middle of the chat rather than a message of theirs.
export function ClubEventLine({
  kind,
  friend,
  mine,
  time,
}: {
  kind: 'joined' | 'left';
  friend: Friend;
  mine: boolean;
  time?: string;
}) {
  const words = mine && kind === 'joined' ? t().chat.youJoined : kind === 'joined' ? t().chat.joined(friend.name) : t().chat.left(friend.name);
  return (
    <View style={styles.line} accessible accessibilityLabel={time ? `${words}, ${time}` : words}>
      <Avatar uri={friend.avatarUri} name={friend.name} size={18} />
      <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.text}>
        {words}
        {time ? <Text variant="caption" color="textMuted">{` · ${time}`}</Text> : null}
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  line: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    maxWidth: '100%',
    marginVertical: spacing.xs,
    paddingLeft: 3,
    paddingRight: spacing.md,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  text: {
    flexShrink: 1,
  },
}));
