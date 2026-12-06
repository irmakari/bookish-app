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
import { t } from '@/i18n';

type Tab = 'following' | 'followers' | 'find';

export default function PeopleScreen() {
  const params = useLocalSearchParams<{ tab?: Tab }>();
  const social = useFeedState();
  // "· şu an okuyor: X", when what they are reading is known.
  const nowReading = (id: string) => {
    const book = readingNow(id, social)[0];
    return book ? t().people.readingNow(book.title) : '';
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
      <PageHeader style={styles.header} title={t().people.title} />
      <Tabs
        options={[
          { value: 'following', label: t().people.following(social.following.length) },
          { value: 'followers', label: t().people.followers(social.followers.length) },
          { value: 'find', label: t().people.find },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === 'find' ? (
        <TextField value={query} onChangeText={setQuery} placeholder={t().people.searchPlaceholder} autoCapitalize="none" autoCorrect={false} />
      ) : null}
      {tab === 'find' && !query.trim() && found?.length ? (
        <SectionHeader title={t().people.newcomers} />
      ) : null}

      {searching ? (
        <ActivityIndicator color={colors.textSecondary} />
      ) : failed ? (
        <EmptyState title={t().people.loadFailed} body={t().people.checkInternet} />
      ) : list.length === 0 ? (
        tab === 'following' ? (
          <EmptyState title={t().people.noFollowing} body={t().people.noFollowingBody} />
        ) : tab === 'find' ? (
          query.trim() ? (
            <EmptyState title={t().people.noMatch} />
          ) : (
            <EmptyState title={t().people.noReaders} body={t().people.noReadersBody} />
          )
        ) : (
          <EmptyState title={t().people.noFollowers} />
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
                subtitle={`@${person.handle}${followsMe(person.id) && tab !== 'followers' ? t().people.followsYou : ''}${nowReading(person.id)}`}
                onPress={() => router.push({ pathname: '/friend/[id]', params: { id: person.id } })}
                trailing={
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      tapFeedback();
                      toggleFollow(person);
                      showToast(following ? t().people.unfollowed(person.name) : t().people.followed(person.name));
                    }}
                    style={[styles.follow, following && styles.following]}
                  >
                    <Text variant="label" color={following ? 'text' : 'textOnAccent'}>
                      {following ? t().people.followingButton : followsMe(person.id) ? t().people.followBack : t().people.follow}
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
