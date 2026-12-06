import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Avatar, BackButton, EmptyState, ListRow, PageHeader, Screen, SectionHeader, showToast, Tabs, Text, TextField } from '@/components/ui';
import type { Friend } from '@/data/feed';
import {
  followsMe,
  readingNow,
  refreshSocial,
  searchPeople,
  toggleFollow,
  useFeedState,
  usePeople,
} from '@/features/feed/feedStore';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

type Tab = 'following' | 'followers' | 'find';

export default function PeopleScreen() {
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const social = useFeedState();
  // "· şu an okuyor: X", when what they are reading is known.
  const nowReading = (id: string) => {
    const book = readingNow(id, social)[0];
    return book ? ` · şu an okuyor: ${book.title}` : '';
  };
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

  // Pulling down asks again: who follows whom, or the search.
  const refresh = () =>
    tab === 'find'
      ? searchPeople(query).then(
          (people) => {
            setFound(people);
            setFailed(false);
          },
          () => setFailed(true),
        )
      : refreshSocial();

  const known = (ids: string[]) => ids.map((id) => social.people[id]).filter((p): p is Friend => !!p);
  const list = tab === 'following' ? known(social.following) : tab === 'followers' ? known(social.followers) : found ?? [];
  const searching = tab === 'find' && found === null && !failed;

  return (
    <Screen scroll onRefresh={refresh} contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} title="Okurlar" />
      <Tabs
        options={[
          { value: 'following', label: `Takip ettiklerin · ${social.following.length}` },
          { value: 'followers', label: `Takipçiler · ${social.followers.length}` },
          { value: 'find', label: 'Bul' },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'find' ? (
        <TextField value={query} onChangeText={setQuery} placeholder="İsim ya da kullanıcı adı" autoCapitalize="none" autoCorrect={false} />
      ) : null}
      {tab === 'find' && !query.trim() && found?.length ? (
        <SectionHeader title="Yeni katılanlar" />
      ) : null}

      {searching ? (
        <ActivityIndicator color={colors.textSecondary} />
      ) : failed ? (
        <EmptyState title="Okurlar yüklenemedi." body="İnternetini kontrol et." />
      ) : list.length === 0 ? (
        tab === 'following' ? (
          <EmptyState title="Henüz kimseyi takip etmiyorsun." body="“Bul” sekmesinden okurlar keşfet." />
        ) : tab === 'find' ? (
          query.trim() ? (
            <EmptyState title="Bu isimde bir okur bulunamadı." />
          ) : (
            <EmptyState title="Henüz başka okur yok." body="Arkadaşlarını Bookish’e davet et." />
          )
        ) : (
          <EmptyState title="Henüz takipçin yok." />
        )
      ) : (
        <View style={styles.list}>
          {list.map((person) => {
            const following = social.following.includes(person.id);
            return (
              <ListRow
                key={person.id}
                bare
                leading={<Avatar uri={person.avatarUri} name={person.name} size={44} />}
                title={person.name}
                subtitle={`@${person.handle}${followsMe(person.id) && tab !== 'followers' ? ' · seni takip ediyor' : ''}${nowReading(person.id)}`}
                onPress={() => router.push({ pathname: '/friend/[id]', params: { id: person.id } })}
                trailing={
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
                }
              />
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
  header: {
    marginTop: -spacing.md,
  },
  list: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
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
