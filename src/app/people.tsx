import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Avatar, BackButton, Chip, Screen, showToast, Text, TextField } from '@/components/ui';
import type { Friend } from '@/data/feed';
import { followsMe, searchPeople, toggleFollow, useFeedState, usePeople } from '@/features/feed/feedStore';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

type Tab = 'following' | 'followers' | 'find';

export default function PeopleScreen() {
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const social = useFeedState();
  const [tab, setTab] = useState<Tab>(params.tab ?? 'following');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Friend[] | null>(null);
  const [failed, setFailed] = useState(false);

  usePeople(tab === 'following' ? social.following : tab === 'followers' ? social.followers : []);

  // Asks the server a moment after typing stops.
  useEffect(() => {
    if (tab !== 'find') return;
    let current = true;
    const timer = setTimeout(() => {
      searchPeople(query)
        .then((people) => {
          if (!current) return;
          setFound(people);
          setFailed(false);
        })
        .catch(() => current && setFailed(true));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, tab]);

  const known = (ids: string[]) => ids.map((id) => social.people[id]).filter((p): p is Friend => !!p);
  const list = tab === 'following' ? known(social.following) : tab === 'followers' ? known(social.followers) : found ?? [];
  const searching = tab === 'find' && found === null && !failed;

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <Text variant="title" style={styles.title}>
        Okurlar
      </Text>
      <View style={styles.tabs}>
        <Chip label={`Takip ettiklerin · ${social.following.length}`} selected={tab === 'following'} onPress={() => setTab('following')} />
        <Chip label={`Takipçiler · ${social.followers.length}`} selected={tab === 'followers'} onPress={() => setTab('followers')} />
        <Chip label="Bul" icon="search" selected={tab === 'find'} onPress={() => setTab('find')} />
      </View>

      {tab === 'find' ? (
        <TextField value={query} onChangeText={setQuery} placeholder="İsim ya da kullanıcı adı" autoCapitalize="none" autoCorrect={false} />
      ) : null}
      {tab === 'find' && !query.trim() && found?.length ? (
        <Text variant="label" color="textSecondary">
          Yeni katılanlar
        </Text>
      ) : null}

      {searching ? (
        <ActivityIndicator color={colors.textSecondary} />
      ) : failed ? (
        <Text color="textSecondary">Okurlar yüklenemedi. İnternetini kontrol et.</Text>
      ) : list.length === 0 ? (
        <Text color="textSecondary">
          {tab === 'following'
            ? 'Henüz kimseyi takip etmiyorsun. “Bul” sekmesinden okurlar keşfet.'
            : tab === 'find'
              ? query.trim()
                ? 'Bu isimde bir okur bulunamadı.'
                : 'Henüz başka okur yok. Arkadaşlarını Bookish’e davet et.'
              : 'Henüz takipçin yok.'}
        </Text>
      ) : (
        <View style={styles.list}>
          {list.map((person) => {
            const following = social.following.includes(person.id);
            return (
              <View key={person.id} style={styles.row}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/friend/[id]', params: { id: person.id } })}
                  style={styles.person}
                >
                  <Avatar uri={person.avatarUri} name={person.name} size={44} />
                  <View style={styles.personText}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {person.name}
                    </Text>
                    <Text variant="small" color="textSecondary" numberOfLines={1}>
                      @{person.handle}
                      {followsMe(person.id) && tab !== 'followers' ? ' · seni takip ediyor' : ''}
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    tapFeedback();
                    toggleFollow(person);
                    showToast(following ? `${person.name} takipten çıkarıldı` : `${person.name} takip ediliyor`);
                  }}
                  style={[styles.follow, following && styles.following]}
                >
                  <Text variant="label" color={following ? 'text' : 'textOnAccent'}>
                    {following ? 'Takiptesin' : followsMe(person.id) ? 'Geri takip et' : 'Takip et'}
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
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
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
