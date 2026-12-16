import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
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
  showToast,
  Tabs,
  Text,
} from '@/components/ui';
import { bookById } from '@/data/books';
import { FeedCard } from '@/features/feed/FeedCard';
import {
  fetchFriendShelf,
  fetchPostsBy,
  findPost,
  type FriendShelf,
  followsMe,
  isBlocked,
  isFriend,
  postitsLeftFor,
  refreshSocial,
  useFeedState,
} from '@/features/feed/feedStore';
import { followOrAsk } from '@/features/feed/follow';
import { confirmBlock, confirmUnblock, SafetySheet, type SafetyTarget } from '@/features/safety/SafetySheet';
import { BookCover } from '@/features/book/BookCover';
import { ListLedge } from '@/features/lists/ListLedge';
import { listsOf, refreshListsOf, useLists } from '@/features/lists/listStore';
import { refreshChallenges, useChallenges } from '@/features/challenges/challengeStore';
import { refreshClubs, useClubs } from '@/features/club/clubStore';
import { useLibrary } from '@/features/library/libraryStore';
import { SharedPart } from '@/features/profile/SharedPart';
import { sharedBooks, sharedWith } from '@/features/profile/sharedWith';
import { Bookcase } from '@/features/shelf/Bookcase';
import { colors, fonts, spacing, themed } from '@/theme';
import { t } from '@/i18n';
import { todayIso } from '@/lib/dates';

type Tab = 'shelf' | 'posts' | 'lists' | 'shared';
type Posts = { owner: string; ids: string[]; oldest?: string; more: boolean; loading: boolean; failed: boolean };

export default function FriendShelfScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const social = useFeedState();
  const left = postitsLeftFor(id, social);
  const following = social.following.includes(id);
  const [shelf, setShelf] = useState<FriendShelf | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  // Their reading lists, as far as they let the reader see them.
  const lists = listsOf(id, useLists());
  // What the two readers share: clubs and challenges both are in, and the
  // books on both shelves.
  const clubs = useClubs();
  const challenges = useChallenges();
  const library = useLibrary();
  // The menu at the top right: report the reader or block them. The report
  // sheet opens once the menu has gone.
  const [menu, setMenu] = useState(false);
  const [reportNext, setReportNext] = useState<SafetyTarget | null>(null);
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const blocked = isBlocked(id, social);
  // Which part of their page is open; until the reader picks, the shelf, or
  // their posts when the shelf is closed to the reader.
  const [pick, setPick] = useState<{ owner: string; tab: Tab } | null>(null);
  const picked = pick?.owner === id ? pick.tab : null;
  // Their posts, read when that part is first opened.
  const [read, setRead] = useState<Posts | null>(null);
  const posts = read?.owner === id ? read : null;
  const asked = useRef<string | null>(null);
  // The bar's place on the page, to draw its hairline once the page passes under it.
  const [barY, setBarY] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  const readPosts = (older?: string) => {
    const owner = id;
    asked.current = owner;
    const kept = (current: Posts | null) => (current?.owner === owner ? current : null);
    setRead((current) => ({ owner, ids: kept(current)?.ids ?? [], oldest: kept(current)?.oldest, more: false, loading: true, failed: false }));
    return fetchPostsBy(owner, older)
      .then((answer) =>
        setRead((current) => ({
          owner,
          ids: older ? [...(kept(current)?.ids ?? []), ...answer.ids] : answer.ids,
          oldest: answer.oldest ?? kept(current)?.oldest,
          more: answer.more,
          loading: false,
          failed: false,
        })),
      )
      .catch(() =>
        setRead((current) => ({
          owner,
          ids: kept(current)?.ids ?? [],
          oldest: kept(current)?.oldest,
          more: !!kept(current)?.more,
          loading: false,
          failed: true,
        })),
      );
  };
  // The first time their posts are shown.
  const openPosts = () => {
    if (asked.current !== id) void readPosts();
  };

  // Whose page is open, for an answer that comes back after it changed.
  const shown = useRef(id);
  useEffect(() => {
    shown.current = id;
  }, [id]);

  // Pulled down: everything on their page is read again. Who follows whom
  // comes first, since that decides whether their shelf opens to the reader.
  const refresh = async () => {
    const owner = id;
    await refreshSocial();
    await Promise.all([
      fetchFriendShelf(owner).then(
        (result) => {
          if (shown.current !== owner) return;
          setShelf(result);
          setFailed(false);
        },
        // Their page stays as it was, and the reader is told it is not fresh.
        () => {
          if (shown.current !== owner) return;
          setFailed(true);
          showToast(`${t().visit.loadFailed} ${t().people.checkInternet}`);
        },
      ),
      refreshListsOf(owner),
      refreshClubs(),
      refreshChallenges(),
      asked.current === owner ? readPosts() : null,
    ]);
  };

  useEffect(() => {
    refreshListsOf(id);
  }, [id, social.following.length]);


  useEffect(() => {
    let current = true;
    fetchFriendShelf(id)
      .then((result) => {
        if (!current) return;
        setShelf(result);
        // A closed shelf opens their page on their posts.
        if (result && !result.visible && !picked && !isBlocked(id)) openPosts();
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
    // Following or unfollowing can open or close the shelf. Which part is
    // picked only matters on the answer, not as a reason to ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, social.following.length]);

  if (!shelf) {
    return (
      <Screen>
        <BackButton />
        {shelf === undefined && !failed ? (
          <ActivityIndicator color={colors.textSecondary} />
        ) : (
          <EmptyState
            title={failed ? t().visit.loadFailed : t().visit.notFound}
            body={failed ? t().people.checkInternet : undefined}
            action={
              failed
                ? {
                    label: t().visit.retry,
                    onPress: () => {
                      setFailed(false);
                      void refresh();
                    },
                  }
                : undefined
            }
          />
        )}
      </Screen>
    );
  }

  const friend = social.people[id] ?? shelf.friend;
  const followers = shelf.otherFollowers + (following ? 1 : 0);
  const notes = Object.fromEntries(left.map((note) => [note.bookId, [note.color]]));
  const together = sharedWith(id, clubs.userId, clubs.clubs, challenges.challenges, todayIso());
  const inCommon = sharedBooks(library.entries, shelf.statuses);
  const tabs: { value: Tab; label: string }[] = [
    { value: 'shelf', label: t().visit.tabShelf },
    { value: 'posts', label: t().visit.tabPosts },
    ...(lists.length ? [{ value: 'lists' as const, label: t().visit.tabLists }] : []),
    ...(together.length || inCommon.length ? [{ value: 'shared' as const, label: t().visit.tabShared }] : []),
  ];
  const tab: Tab = picked && tabs.some((option) => option.value === picked) ? picked : shelf.visible ? 'shelf' : 'posts';
  const theirPosts = (posts?.ids ?? []).map((postId) => findPost(social, postId)).filter((item) => !!item);

  return (
    <View style={styles.root}>
      <Screen
        scroll
        contentStyle={styles.content}
        // The bar of their page's parts stays at the top while it scrolls.
        stickyHeaderIndices={blocked ? undefined : [1]}
        onRefresh={refresh}
        onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > barY + 1)}
      >
        <View style={styles.top}>
          <View style={styles.topRow}>
            <BackButton />
            <IconButton plain icon="more" label={t().visit.options} onPress={() => setMenu(true)} />
          </View>
          <View style={styles.header}>
            <Avatar uri={friend.avatarUri} name={friend.name} size={64} />
            <View style={styles.headerText}>
              <Text variant="eyebrow" color="textSecondary">
                {t().visit.eyebrow}
              </Text>
              <Text variant="title">{t().visit.title(friend.name)}</Text>
              <Text variant="small" color="textSecondary">
                @{friend.handle}
                {t().visit.stats(shelf.visible ? shelf.books : null, followers)}
                {followsMe(friend.id) ? t().people.followsYou : ''}
              </Text>
            </View>
          </View>
          {shelf.bio ? <Text color="textSecondary">{shelf.bio}</Text> : null}
          {blocked ? (
            <Card style={styles.closed}>
              <Icon name="block" size={22} color="textSecondary" />
              <Text variant="subheading" align="center">
                {t().visit.youBlocked(friend.name)}
              </Text>
              <Text variant="small" color="textSecondary" align="center">
                {t().visit.youBlockedBody}
              </Text>
              <Button variant="secondary" label={t().blocked.unblock} onPress={() => void confirmUnblock(friend)} />
            </Card>
          ) : (
            <Button
              variant={following ? 'secondary' : 'primary'}
              label={following ? t().people.followingButton : followsMe(friend.id) ? t().people.followBack : t().people.follow}
              onPress={() => void followOrAsk(friend, shelf.visible && shelf.visibility === 'friends')}
            />
          )}
        </View>

        {blocked ? null : (
          <View
            style={[styles.bar, scrolled && styles.barScrolled]}
            onLayout={(event) => setBarY(event.nativeEvent.layout.y)}
          >
            <Tabs
              options={tabs}
              value={tab}
              onChange={(next) => {
                setPick({ owner: id, tab: next });
                if (next === 'posts') openPosts();
              }}
            />
          </View>
        )}

        {blocked ? null : tab === 'shelf' ? (
          <View style={styles.part}>
            {shelf.reading.length ? (
              <Section title={t().visit.readingNow} style={styles.readingList}>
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

            {shelf.visible ? (
              <>
                <Bookcase entries={shelf.entries} lit borrowed notes={notes} owner={friend.id} />
                <Text variant="small" color="textSecondary" align="center">
                  {isFriend(friend.id, social) ? t().visit.tapFriend : t().visit.tapOther}
                </Text>
              </>
            ) : (
              <Card style={styles.closed}>
                <Icon name="lock" size={22} color="textSecondary" />
                <Text variant="subheading" align="center">
                  {shelf.visibility === 'friends' ? t().visit.friendsShelf : t().visit.hiddenShelf}
                </Text>
                <Text variant="small" color="textSecondary" align="center">
                  {shelf.visibility === 'friends'
                    ? t().visit.friendsShelfBody(friend.name)
                    : t().visit.hiddenShelfBody(friend.name)}
                </Text>
              </Card>
            )}

            {left.length ? (
              <Section title={t().visit.yourNotes}>
                {left.map((note) => (
                  <View key={note.id} style={[styles.leftNote, { backgroundColor: note.color }]}>
                    <RNText style={styles.leftText}>{note.text}</RNText>
                    <RNText style={styles.leftBook}>— {bookById(note.bookId)?.title ?? ''}</RNText>
                  </View>
                ))}
              </Section>
            ) : null}
          </View>
        ) : tab === 'posts' ? (
          <View style={styles.posts}>
            {theirPosts.map((item) => (
              <FeedCard key={item.id} item={item} />
            ))}
            {!posts || posts.loading ? (
              <ActivityIndicator color={colors.textSecondary} style={styles.loading} />
            ) : posts.failed ? (
              <EmptyState
                title={t().visit.postsFailed}
                body={t().people.checkInternet}
                action={{ label: t().visit.retry, onPress: () => readPosts(theirPosts.length ? posts.oldest : undefined) }}
              />
            ) : theirPosts.length === 0 ? (
              <EmptyState title={t().visit.noPosts(friend.name)} />
            ) : posts.more ? (
              <Button variant="quiet" label={t().visit.olderPosts} onPress={() => readPosts(posts.oldest)} />
            ) : null}
          </View>
        ) : tab === 'lists' ? (
          <View style={styles.lists}>
            {lists.map((list) => (
              <ListLedge key={list.id} list={list} showVisibility={false} />
            ))}
          </View>
        ) : (
          <SharedPart together={together} books={inCommon} />
        )}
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
            title={t().visit.report}
            chevron={false}
            onPress={() => {
              setReportNext({ kind: 'profile', id: friend.id, person: friend });
              setMenu(false);
            }}
          />
          <ListRow
            leading="block"
            title={blocked ? t().blocked.unblock : t().visit.block}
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
  top: {
    gap: spacing.xl,
  },
  // Pinned under the status bar, over the page scrolling beneath it.
  bar: {
    marginHorizontal: -spacing.screen,
    // The page's gap above the bar is taken back in its own padding, so it
    // covers what scrolls under it.
    marginTop: -spacing.md,
    marginBottom: -spacing.md,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: 'transparent',
  },
  barScrolled: {
    borderBottomColor: colors.border,
  },
  part: {
    gap: spacing.xl,
  },
  posts: {
    // The posts bring their own padding between them.
    marginTop: -spacing.md,
  },
  loading: {
    paddingVertical: spacing.xxl,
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
