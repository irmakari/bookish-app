import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, BackButton, Chip, Screen, showToast, Text, TextField } from '@/components/ui';
import { type Friend, friends } from '@/data/feed';
import { toggleFollow, useProfile } from '@/features/profile/profileStore';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

type Tab = 'following' | 'followers' | 'find';

// People without shelves in the mock: they can be followed, not visited.
const others: Friend[] = [
  { id: 'deniz-k', name: 'Deniz K.', handle: 'denizkitap' },
  { id: 'arda', name: 'Arda', handle: 'ardaokuyor' },
  { id: 'melis', name: 'Melis', handle: 'melisinrafi' },
  { id: 'baris', name: 'Barış', handle: 'barisvesayfa' },
  { id: 'ilayda', name: 'İlayda', handle: 'ilaydareads' },
];

const everyone = [...Object.values(friends), ...others];
// Who follows the reader back, for the mock.
const followerIds = ['ece', 'mert', 'zeynep', 'selin', 'arda', 'melis'];

export default function PeopleScreen() {
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const profile = useProfile();
  const [tab, setTab] = useState<Tab>(params.tab ?? 'following');
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase('tr-TR');

  const list =
    tab === 'following'
      ? everyone.filter((person) => profile.following.includes(person.id))
      : tab === 'followers'
        ? everyone.filter((person) => followerIds.includes(person.id))
        : everyone.filter(
            (person) =>
              !needle ||
              person.name.toLocaleLowerCase('tr-TR').includes(needle) ||
              person.handle.includes(needle),
          );

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <Text variant="title" style={styles.title}>
        Okurlar
      </Text>
      <View style={styles.tabs}>
        <Chip label={`Takip ettiklerin · ${profile.following.length}`} selected={tab === 'following'} onPress={() => setTab('following')} />
        <Chip label={`Takipçiler · ${followerIds.length}`} selected={tab === 'followers'} onPress={() => setTab('followers')} />
        <Chip label="Bul" icon="search" selected={tab === 'find'} onPress={() => setTab('find')} />
      </View>

      {tab === 'find' ? (
        <TextField value={query} onChangeText={setQuery} placeholder="İsim ya da kullanıcı adı" autoCapitalize="none" autoCorrect={false} />
      ) : null}

      {list.length === 0 ? (
        <Text color="textSecondary">
          {tab === 'following'
            ? 'Henüz kimseyi takip etmiyorsun. “Bul” sekmesinden okurlar keşfet.'
            : tab === 'find'
              ? 'Bu isimde bir okur bulunamadı.'
              : 'Henüz takipçin yok.'}
        </Text>
      ) : (
        <View style={styles.list}>
          {list.map((person) => {
            const following = profile.following.includes(person.id);
            const hasShelf = !!friends[person.id];
            return (
              <View key={person.id} style={styles.row}>
                <Pressable
                  accessibilityRole="button"
                  disabled={!hasShelf}
                  onPress={() => router.push({ pathname: '/friend/[id]', params: { id: person.id } })}
                  style={styles.person}
                >
                  <Avatar name={person.name} size={44} />
                  <View style={styles.personText}>
                    <Text variant="bodyStrong">{person.name}</Text>
                    <Text variant="small" color="textSecondary">
                      @{person.handle}
                      {followerIds.includes(person.id) && tab !== 'followers' ? ' · seni takip ediyor' : ''}
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    tapFeedback();
                    toggleFollow(person.id);
                    showToast(following ? `${person.name} takipten çıkarıldı` : `${person.name} takip ediliyor`);
                  }}
                  style={[styles.follow, following && styles.following]}
                >
                  <Text variant="label" color={following ? 'text' : 'textOnAccent'}>
                    {following ? 'Takiptesin' : 'Takip et'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  title: {
    marginTop: -spacing.md,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  list: {
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  person: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  personText: {
    flex: 1,
    gap: 1,
  },
  follow: {
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  following: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
}));
