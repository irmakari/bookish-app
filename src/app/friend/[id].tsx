import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text as RNText, View } from 'react-native';

import { Avatar, BackButton, Button, Screen, showToast as showSimpleToast, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { fetchFriendShelf, type FriendShelf, followsMe, postitsLeftFor, toggleFollow, useFeedState } from '@/features/feed/feedStore';
import { Bookcase } from '@/features/shelf/Bookcase';
import { genitive } from '@/lib/turkish';
import { colors, fonts, spacing, themed } from '@/theme';

export default function FriendShelfScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const social = useFeedState();
  const left = postitsLeftFor(id, social);
  const following = social.following.includes(id);
  const [shelf, setShelf] = useState<FriendShelf | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    fetchFriendShelf(id)
      .then((result) => current && setShelf(result))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [id]);

  if (!shelf) {
    return (
      <Screen>
        <BackButton />
        {shelf === undefined && !failed ? (
          <ActivityIndicator color={colors.textSecondary} />
        ) : (
          <Text color="textSecondary">{failed ? 'Raf yüklenemedi. İnternetini kontrol et.' : 'Bu raf bulunamadı.'}</Text>
        )}
      </Screen>
    );
  }

  const friend = social.people[id] ?? shelf.friend;
  const followers = shelf.followers + (following ? 1 : 0) - (shelf.followed ? 1 : 0);

  const notes = Object.fromEntries(left.map((note) => [note.bookId, note.color]));

  return (
    <View style={styles.root}>
      <Screen scroll contentStyle={styles.content}>
        <BackButton />
        <View style={styles.header}>
          <Avatar uri={friend.avatarUri} name={friend.name} size={64} />
          <View style={styles.headerText}>
            <Text variant="eyebrow" color="textSecondary">
              Raf ziyareti
            </Text>
            <Text variant="title">{genitive(friend.name)} rafı</Text>
            <Text variant="small" color="textSecondary">
              @{friend.handle} · {shelf.books} kitap · {followers} takipçi
              {followsMe(friend.id) ? ' · seni takip ediyor' : ''}
            </Text>
          </View>
        </View>
        {shelf.bio ? <Text color="textSecondary">{shelf.bio}</Text> : null}
        <Button
          variant={following ? 'secondary' : 'primary'}
          label={following ? 'Takiptesin' : 'Takip et'}
          onPress={() => {
            toggleFollow(friend);
            showSimpleToast(following ? `${friend.name} takipten çıkarıldı` : `${friend.name} takip ediliyor`);
          }}
        />

        <Bookcase entries={shelf.entries} lit borrowed notes={notes} owner={friend.id} />
        <Text variant="small" color="textSecondary" align="center">
          Bir kitaba dokun; içine bak, beğendiysen post-it bırak.
        </Text>

        {left.length ? (
          <View style={styles.leftList}>
            <Text variant="subheading">Bıraktığın notlar</Text>
            {left.map((note) => (
              <View key={note.id} style={[styles.leftNote, { backgroundColor: note.color }]}>
                <RNText style={styles.leftText}>{note.text}</RNText>
                <RNText style={styles.leftBook}>— {bookById(note.bookId)?.title ?? ''}</RNText>
              </View>
            ))}
          </View>
        ) : null}
      </Screen>
    </View>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: -spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  leftList: {
    gap: spacing.md,
  },
  leftNote: {
    padding: spacing.lg,
    borderRadius: 2,
    transform: [{ rotate: '-1deg' }],
  },
  leftBook: {
    marginTop: spacing.xs,
    fontFamily: fonts.hand,
    fontSize: 16,
    color: '#3B2A20',
    opacity: 0.7,
  },
  leftText: {
    fontFamily: fonts.hand,
    fontSize: 20,
    lineHeight: 24,
    color: '#3B2A20',
  },
}));
