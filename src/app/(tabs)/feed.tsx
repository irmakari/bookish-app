import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Button, Chip, IconButton, Screen, Text } from '@/components/ui';
import type { FeedItem } from '@/data/feed';
import { pageNotes } from '@/data/feed';
import { allPosts, useFeedState } from '@/features/feed/feedStore';
import { bookViewById, useLibrary } from '@/features/library/libraryStore';
import { FeedCard } from '@/features/feed/FeedCard';
import { PageNotes } from '@/features/feed/PageNotes';
import { spacing, themed } from '@/theme';

type Filter = 'all' | 'quote' | 'finished' | 'shelf' | 'mine';

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'quote', label: 'Alıntılar' },
  { value: 'finished', label: 'Bitirilenler' },
  { value: 'shelf', label: 'Raflar' },
  { value: 'mine', label: 'Benim' },
];

function matches(item: FeedItem, filter: Filter): boolean {
  if (filter === 'all') return true;
  if (filter === 'shelf') return item.kind === 'shelf' || item.kind === 'postit';
  if (filter === 'mine') return item.friend.id === 'me';
  return item.kind === filter;
}

export default function FeedScreen() {
  const [filter, setFilter] = useState<Filter>('all');
  const state = useFeedState();
  useLibrary();
  const notesBook = bookViewById(pageNotes.book.id);
  const items = allPosts(state).filter((item) => matches(item, filter));

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="eyebrow" color="textSecondary">
            Arkadaşların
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

      {filter === 'all' ? (
        <View style={styles.section}>
          <Text variant="subheading">{notesBook?.status === 'read' ? 'Bitirdiğin kitapta' : 'Okuduğun kitapta'}</Text>
          <PageNotes />
        </View>
      ) : null}

      <View style={styles.section}>
        {filter === 'all' ? <Text variant="subheading">Arkadaşlarından</Text> : null}
        {items.map((item) => (
          <FeedCard key={item.id} item={item} />
        ))}
        {items.length === 0 ? (
          <View style={styles.empty}>
            <Text variant="subheading" align="center">
              {filter === 'mine' ? 'Henüz bir şey paylaşmadın' : 'Burada şimdilik bir şey yok'}
            </Text>
            <Text color="textSecondary" align="center">
              {filter === 'mine'
                ? 'Bir alıntı, kısa bir inceleme ya da okurken aklına gelenler. Arkadaşların akışında görünür.'
                : 'Arkadaşların paylaştıkça burada görünecek.'}
            </Text>
            <Button label="Gönderi paylaş" onPress={() => router.push('/compose')} />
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
