import { router, useFocusEffect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button, Chip, IconButton, Screen, Text } from '@/components/ui';
import type { FeedItem } from '@/data/feed';
import { allPosts, friendNotesFor, isMine, refreshSocial, useFeedState } from '@/features/feed/feedStore';
import { useLibrary } from '@/features/library/libraryStore';
import { FeedCard } from '@/features/feed/FeedCard';
import { PageNotes } from '@/features/feed/PageNotes';
import { spacing, themed } from '@/theme';

type Filter = 'all' | 'following' | 'quote' | 'finished' | 'shelf' | 'mine';

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'following', label: 'Takip' },
  { value: 'quote', label: 'Alıntılar' },
  { value: 'finished', label: 'Bitirilenler' },
  { value: 'shelf', label: 'Raflar' },
  { value: 'mine', label: 'Benim' },
];

function matches(item: FeedItem, filter: Filter, following: string[]): boolean {
  if (filter === 'all') return true;
  if (filter === 'following') return following.includes(item.friend.id) || item.kind === 'postit';
  if (filter === 'shelf') return item.kind === 'shelf' || item.kind === 'postit';
  if (filter === 'mine') return isMine(item);
  return item.kind === filter;
}

export default function FeedScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const state = useFeedState();
  const library = useLibrary();
  useFocusEffect(() => {
    refreshSocial();
  });
  // The book being read that friends left the most notes in.
  const notesBookId = Object.entries(library.entries)
    .filter(([, entry]) => entry.status === 'reading')
    .map(([id]) => ({ id, count: friendNotesFor(id, state).length }))
    .filter((book) => book.count > 0)
    .sort((a, b) => b.count - a.count)[0]?.id;
  const items = allPosts(state).filter((item) => matches(item, filter, state.following));

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="eyebrow" color="textSecondary">
            Okurlar
          </Text>
          <Text variant="display" accessibilityRole="header">
            Akış
          </Text>
        </View>
        <View style={styles.headerActions}>
          <IconButton icon="addFriend" label="Arkadaş bul" onPress={() => router.push('/people')} />
          <IconButton icon="plus" label="Gönderi paylaş" onPress={() => router.push('/compose')} />
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.chipsScroller}
        contentContainerStyle={styles.chips}
      >
        {filters.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={filter === option.value}
            onPress={() => setFilter(option.value)}
          />
        ))}
      </ScrollView>

      {filter === 'all' && notesBookId ? (
        <View style={styles.section}>
          <Text variant="subheading">Okuduğun kitapta</Text>
          <PageNotes bookId={notesBookId} />
        </View>
      ) : null}

      <View style={styles.section}>
        
        {items.map((item) => (
          <FeedCard key={item.id} item={item} />
        ))}
        {items.length === 0 ? (
          <View style={styles.empty}>
            <Text variant="subheading" align="center">
              {filter === 'mine'
                ? 'Henüz bir şey paylaşmadın'
                : filter === 'following' && state.following.length === 0
                  ? 'Henüz kimseyi takip etmiyorsun'
                  : filter === 'all'
                    ? 'Henüz kimse paylaşmadı'
                    : 'Burada şimdilik bir şey yok'}
            </Text>
            <Text color="textSecondary" align="center">
              {filter === 'mine'
                ? 'Bir alıntı, kısa bir inceleme ya da okurken aklına gelenler. Arkadaşların akışında görünür.'
                : filter === 'following' && state.following.length === 0
                  ? 'Okurları takip et; paylaştıkları alıntılar ve incelemeler burada toplanır.'
                  : filter === 'all'
                    ? 'İlk alıntıyı ya da incelemeyi sen paylaş.'
                    : 'Okurlar paylaştıkça burada görünecek.'}
            </Text>
            {filter === 'following' && state.following.length === 0 ? (
              <Button label="Okur bul" onPress={() => router.push({ pathname: '/people', params: { tab: 'find' } })} />
            ) : (
              <Button label="Gönderi paylaş" onPress={() => router.push('/compose')} />
            )}
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  headerText: {
    gap: 2,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  empty: {
    gap: spacing.md,
    paddingVertical: spacing.xl,
  },
  chipsScroller: {
    flexGrow: 0,
    marginHorizontal: -spacing.screen,
    marginBottom: -spacing.sm,
  },
  chips: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  section: {
    gap: spacing.md,
  },
}));
