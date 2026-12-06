import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text as RNText, View } from 'react-native';

import {
  Avatar,
  BackButton,
  Button,
  Card,
  EmptyState,
  Icon,
  IconButton,
  ListGroup,
  ListRow,
  Screen,
  Section,
  Sheet,
  showToast as showSimpleToast,
  Text,
} from '@/components/ui';
import { bookById } from '@/data/books';
import {
  fetchFriendShelf,
  type FriendShelf,
  followsMe,
  isBlocked,
  isFriend,
  postitsLeftFor,
  toggleFollow,
  useFeedState,
} from '@/features/feed/feedStore';
import { confirmBlock, confirmUnblock, SafetySheet, type SafetyTarget } from '@/features/safety/SafetySheet';
import { BookCover } from '@/features/book/BookCover';
import { ListLedge } from '@/features/lists/ListLedge';
import { listsOf, refreshListsOf, useLists } from '@/features/lists/listStore';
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
  // Their reading lists, as far as they let the reader see them.
  const lists = listsOf(id, useLists());
  // The menu at the top right: report the reader or block them. The report
  // sheet opens once the menu has gone.
  const [menu, setMenu] = useState(false);
  const [reportNext, setReportNext] = useState<SafetyTarget | null>(null);
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const blocked = isBlocked(id, social);

  useEffect(() => {
    refreshListsOf(id);
  }, [id, social.following.length]);

  useEffect(() => {
    let current = true;
    fetchFriendShelf(id)
      .then((result) => current && setShelf(result))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
    // Following or unfollowing can open or close the shelf.
  }, [id, social.following.length]);

  if (!shelf) {
    return (
      <Screen>
        <BackButton />
        {shelf === undefined && !failed ? (
          <ActivityIndicator color={colors.textSecondary} />
        ) : (
          <EmptyState
            title={failed ? 'Raf yüklenemedi.' : 'Bu raf bulunamadı.'}
            body={failed ? 'İnternetini kontrol et.' : undefined}
          />
        )}
      </Screen>
    );
  }

  const friend = social.people[id] ?? shelf.friend;
  const followers = shelf.followers + (following ? 1 : 0) - (shelf.followed ? 1 : 0);

  const notes = Object.fromEntries(left.map((note) => [note.bookId, [note.color]]));

  return (
    <View style={styles.root}>
      <Screen scroll contentStyle={styles.content}>
        <View style={styles.topRow}>
          <BackButton />
          <IconButton plain icon="more" label="Seçenekler" onPress={() => setMenu(true)} />
        </View>
        <View style={styles.header}>
          <Avatar uri={friend.avatarUri} name={friend.name} size={64} />
          <View style={styles.headerText}>
            <Text variant="eyebrow" color="textSecondary">
              Raf ziyareti
            </Text>
            <Text variant="title">{genitive(friend.name)} rafı</Text>
            <Text variant="small" color="textSecondary">
              @{friend.handle}
              {shelf.visible ? ` · ${shelf.books} kitap` : ''} · {followers} takipçi
              {followsMe(friend.id) ? ' · seni takip ediyor' : ''}
            </Text>
          </View>
        </View>
        {shelf.bio ? <Text color="textSecondary">{shelf.bio}</Text> : null}
        {blocked ? (
          <Card style={styles.closed}>
            <Icon name="block" size={22} color="textSecondary" />
            <Text variant="subheading" align="center">
              {friend.name} kişisini engelledin
            </Text>
            <Text variant="small" color="textSecondary" align="center">
              Birbirinizin paylaştıklarını görmüyorsunuz.
            </Text>
            <Button variant="secondary" label="Engeli kaldır" onPress={() => void confirmUnblock(friend)} />
          </Card>
        ) : (
          <Button
            variant={following ? 'secondary' : 'primary'}
            label={following ? 'Takiptesin' : 'Takip et'}
            onPress={() => {
              toggleFollow(friend);
              showSimpleToast(following ? `${friend.name} takipten çıkarıldı` : `${friend.name} takip ediliyor`);
            }}
          />
        )}

        {!blocked && shelf.reading.length ? (
          <Section title="Şu an okuyor" style={styles.readingList}>
            {shelf.reading.map((book) => (
              <Pressable
                key={book.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })}
                style={({ pressed }) => [styles.readingRow, pressed && styles.pressed]}
              >
                <BookCover book={book} width={40} />
                <View style={styles.readingText}>
                  <Text variant="bodyStrong" numberOfLines={1}>
                    {book.title}
                  </Text>
                  <Text variant="small" color="textSecondary" numberOfLines={1}>
                    {book.author}
                  </Text>
                </View>
              </Pressable>
            ))}
          </Section>
        ) : null}

        {blocked ? null : shelf.visible ? (
          <>
            <Bookcase entries={shelf.entries} lit borrowed notes={notes} owner={friend.id} />
            <Text variant="small" color="textSecondary" align="center">
              {isFriend(friend.id, social)
                ? 'Bir kitaba dokun; içine bak, beğendiysen post-it bırak.'
                : 'Bir kitaba dokun; içine bak. Post-it’i birbirinizi takip edince bırakabilirsin.'}
            </Text>
          </>
        ) : (
          <Card style={styles.closed}>
            <Icon name="lock" size={22} color="textSecondary" />
            <Text variant="subheading" align="center">
              {shelf.visibility === 'friends' ? 'Bu raf arkadaşlara açık' : 'Bu raf gizli'}
            </Text>
            <Text variant="small" color="textSecondary" align="center">
              {shelf.visibility === 'friends'
                ? `${friend.name} rafını yalnızca karşılıklı takipleştiği kişilere gösteriyor. Birbirinizi takip ettiğinizde görebilirsin.`
                : `${friend.name} rafını yalnızca kendisine saklıyor.`}
            </Text>
          </Card>
        )}

        {!blocked && lists.length ? (
          <Section title="Listeleri" style={styles.lists}>
            {lists.map((list) => (
              <ListLedge key={list.id} list={list} showVisibility={false} />
            ))}
          </Section>
        ) : null}

        {left.length ? (
          <Section title="Bıraktığın notlar">
            {left.map((note) => (
              <View key={note.id} style={[styles.leftNote, { backgroundColor: note.color }]}>
                <RNText style={styles.leftText}>{note.text}</RNText>
                <RNText style={styles.leftBook}>— {bookById(note.bookId)?.title ?? ''}</RNText>
              </View>
            ))}
          </Section>
        ) : null}
      </Screen>

      <Sheet
        visible={menu}
        onClose={() => setMenu(false)}
        onHidden={() => {
          if (reportNext) setReporting(reportNext);
          setReportNext(null);
        }}
        title={friend.name}
      >
        <ListGroup>
          <ListRow
            leading="flag"
            title="Şikâyet et"
            chevron={false}
            onPress={() => {
              setReportNext({ kind: 'profile', id: friend.id, person: friend });
              setMenu(false);
            }}
          />
          <ListRow
            leading="block"
            title={blocked ? 'Engeli kaldır' : 'Engelle'}
            danger={!blocked}
            chevron={false}
            onPress={() => {
              setMenu(false);
              void (blocked ? confirmUnblock(friend) : confirmBlock(friend));
            }}
          />
        </ListGroup>
      </Sheet>
      <SafetySheet target={reporting} onClose={() => setReporting(null)} />
    </View>
  );
}

const styles = themed(() => ({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.xl,
  },
  lists: {
    gap: spacing.xl,
  },
  closed: {
    alignItems: 'center',
    gap: spacing.sm,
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
  readingList: {
    // The rows bring their own vertical padding.
    gap: 0,
  },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  readingText: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    backgroundColor: colors.surfacePressed,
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
