import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, Icon, Text } from '@/components/ui';
import { useSavedAvatar } from '@/features/avatar/avatar';
import { useClubs } from '@/features/club/clubStore';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// On a book's page: the clubs reading it together with the reader, each with
// the way into its reading room. Nothing when no club is on this book.
export function ClubReadingLine({ bookId }: { bookId: string }) {
  const { clubs } = useClubs();
  const savedAvatar = useSavedAvatar();
  const reading = clubs.filter((club) => club.current?.bookId === bookId);
  if (!reading.length) return null;

  // The first time, the reader makes their avatar on the way in, as from the club.
  const enter = (clubId: string) =>
    savedAvatar
      ? router.push({ pathname: '/club/[id]/room', params: { id: clubId } })
      : router.push({ pathname: '/avatar', params: { first: '1', club: clubId } });

  return (
    <View style={styles.root}>
      {reading.map((club) => (
        <View key={club.id} style={styles.row}>
          <View style={styles.lamp}>
            <Icon name="lamp" size={18} color="accent" />
          </View>
          <Text
            variant="small"
            color="textSecondary"
            style={styles.text}
            onPress={() => router.push({ pathname: '/club/[id]', params: { id: club.id } })}
          >
            {t().book.withClub(club.name)}
          </Text>
          <Button size="sm" variant="secondary" label={t().book.readInRoom} onPress={() => enter(club.id)} />
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.highlight,
  },
  lamp: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
  },
}));
