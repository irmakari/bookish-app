import { router, useFocusEffect } from 'expo-router';
import { SwipePages } from '@/components/navigation/SwipePages';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import type { ScrollView as GestureScrollView } from 'react-native-gesture-handler';

import { Button, EmptyState, IconButton, PageHeader, Screen, Section, Tabs, Text } from '@/components/ui';
import type { FeedItem } from '@/data/feed';
import { DiscoverView } from '@/features/discover/DiscoverView';
import { allPosts, friendNotesFor, isMine, loadOlderPosts, refreshSocial, useFeedState } from '@/features/feed/feedStore';
import { useLibrary } from '@/features/library/libraryStore';
import { FeedCard } from '@/features/feed/FeedCard';
import { PageNotes } from '@/features/feed/PageNotes';
import { colors, sizes, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Only "whose posts", never "what kind": one question per row keeps it clear.
type Filter = 'all' | 'following' | 'mine';

const filters: { value: Filter; label: () => string }[] = [
  { value: 'all', label: () => t().feed.filterAll },
  { value: 'following', label: () => t().feed.filterFollowing },
  { value: 'mine', label: () => t().feed.filterMine },
];

function matches(item: FeedItem, filter: Filter, following: string[]): boolean {
  if (filter === 'following') return following.includes(item.friend.id);
  if (filter === 'mine') return isMine(item);
  return true;
}

export default function FeedScreen() {
  const [side, setSide] = useState<'feed' | 'discover'>('feed');
  const [filter, setFilter] = useState<Filter>('all');
  // Draws a hairline under the pinned bar once the page has moved under it.
  const [scrolled, setScrolled] = useState(false);
  // Another filter or side starts at its top, not where the last one was left.
  const scrollRef = useRef<GestureScrollView>(null);
  const toTop = () => scrollRef.current?.scrollTo({ y: 0, animated: false });
  const showFilter = (next: Filter) => {
    setFilter(next);
    toTop();
  };
  const showSide = (next: 'feed' | 'discover') => {
    setSide(next);
    toTop();
  };
  // The feed's filters and Keşfet beside them, one after another, for the
  // sideways swipe: Tümü, Takip, Benim, Keşfet.
  const pages = [...filters.map((option) => option.value), 'discover' as const];
  const page = side === 'discover' ? pages.length - 1 : pages.indexOf(filter);
  const showPage = (index: number) => {
    const next = pages[index];
    if (!next) return;
    if (next === 'discover') return showSide('discover');
    setSide('feed');
    showFilter(next);
  };
  const state = useFeedState();
  const library = useLibrary();
  const s = t().feed;
  // Read again each time the tab comes into view (not on every render).
  useFocusEffect(
    useCallback(() => {
      refreshSocial();
    }, []),
  );
  // The book being read that friends left the most notes in.
  const notesBookId = Object.entries(library.entries)
    .filter(([, entry]) => entry.status === 'reading')
    .map(([id]) => ({ id, count: friendNotesFor(id, state).length }))
    .filter((book) => book.count > 0)
    .sort((a, b) => b.count - a.count)[0]?.id;
  const items = allPosts(state).filter((item) => matches(item, filter, state.following));
  // Older posts are read on request, a page at a time; per filter, whether
  // there are none left.
  const [older, setOlder] = useState<{ loading: boolean; done: Partial<Record<Filter, boolean>> }>({ loading: false, done: {} });
  const loadOlder = async () => {
    if (older.loading) return;
    setOlder((current) => ({ ...current, loading: true }));
    const count = await loadOlderPosts(filter);
    setOlder((current) => ({ loading: false, done: { ...current.done, [filter]: count === 0 } }));
  };

  return (
    <SwipePages tab="feed" pages={{ count: pages.length, index: page, onChange: showPage }}>
      <Screen
        scroll
        scrollRef={scrollRef}
        contentStyle={styles.content}
        stickyHeaderIndices={[0]}
        // Pulling the page down reads the feed again.
        onRefresh={refreshSocial}
        onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 4)}
      >
        <PageHeader
          style={[styles.bar, scrolled && styles.barScrolled]}
          tabs={[
            { label: s.feed, selected: side === 'feed', onPress: () => showSide('feed') },
            { label: s.discover, selected: side === 'discover', onPress: () => showSide('discover') },
          ]}
          actions={
            <>
              <IconButton plain icon="addFriend" label={s.findFriends} onPress={() => router.push('/people')} />
              <IconButton plain icon="plus" label={s.newPost} onPress={() => router.push('/compose')} />
            </>
          }
        >
          {side === 'feed' ? <Tabs options={filters.map((option) => ({ value: option.value, label: option.label() }))} value={filter} onChange={showFilter} /> : null}
        </PageHeader>

        {side === 'discover' ? (
          <DiscoverView />
        ) : (
          <>
            {filter === 'all' && notesBookId ? (
              <Section title={s.inYourBook}>
                <PageNotes bookId={notesBookId} />
              </Section>
            ) : null}

            <View style={[styles.section, styles.posts]}>
              {items.map((item) => (
                <FeedCard key={item.id} item={item} />
              ))}
              {items.length === 0 ? (
                // Until the first read comes back, nothing is known to be empty.
                state.loaded ? (
                  <FeedEmpty filter={filter} followsNobody={state.following.length === 0} />
                ) : (
                  <ActivityIndicator color={colors.textSecondary} style={styles.loading} />
                )
              ) : null}
              {items.length >= 10 ? (
                older.done[filter] ? (
                  <Text variant="small" color="textMuted" align="center">
                    {s.noOlder}
                  </Text>
                ) : (
                  <Button variant="quiet" label={s.older} loading={older.loading} onPress={loadOlder} />
                )
              ) : null}
            </View>
          </>
        )}
      </Screen>
    </SwipePages>
  );
}

function FeedEmpty({ filter, followsNobody }: { filter: Filter; followsNobody: boolean }) {
  const s = t().feed;
  const compose = { label: s.newPost, onPress: () => router.push('/compose') };
  if (filter === 'mine') {
    return (
      <EmptyState
        title={s.emptyMineTitle}
        body={s.emptyMineBody}
        action={compose}
      />
    );
  }
  if (filter === 'following' && followsNobody) {
    return (
      <EmptyState
        title={s.emptyFollowingTitle}
        body={s.emptyFollowingBody}
        action={{ label: s.findReaders, onPress: () => router.push({ pathname: '/people', params: { tab: 'find' } }) }}
      />
    );
  }
  if (filter === 'all') {
    return <EmptyState title={s.emptyAllTitle} body={s.emptyAllBody} action={compose} />;
  }
  return <EmptyState title={s.emptyTitle} body={s.emptyBody} action={compose} />;
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  // The header stays pinned; it carries the page colour so posts slide
  // under it, and a hairline once they do.
  bar: {
    marginHorizontal: -spacing.screen,
    marginTop: -spacing.lg,
    // Pulls the first section up; the posts bring their own top padding.
    marginBottom: -spacing.lg,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: sizes.hairline,
    borderBottomColor: 'transparent',
  },
  barScrolled: {
    borderBottomColor: colors.border,
  },
  section: {
    gap: spacing.md,
  },
  posts: {
    marginTop: -spacing.md,
  },
  loading: {
    paddingVertical: spacing.xxl,
  },
}));
