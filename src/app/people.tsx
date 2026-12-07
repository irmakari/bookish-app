import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Avatar, BackButton, EmptyState, ListRow, PageHeader, Screen, SearchField, SectionHeader, Tabs, Text } from '@/components/ui';
import type { Friend } from '@/data/feed';
import {
  followsMe,
  readingNow,
  refreshSocial,
  searchPeople,
  suggestPeople,
  type Suggestions,
  useFeedState,
  usePeople,
} from '@/features/feed/feedStore';
import { followOrAsk } from '@/features/feed/follow';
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
  // Before anything is typed: who the reader may want to follow. Read once
  // per visit, so someone just followed stays in place with their button.
  const [suggested, setSuggested] = useState<Suggestions | null>(null);
  const [failed, setFailed] = useState(false);
  const typed = query.trim();

  usePeople(tab === 'following' ? social.following : tab === 'followers' ? social.followers : []);

  // Asks the server a moment after typing stops.
  useEffect(() => {
    if (tab !== 'find' || !typed) return;
    let current = true;
    const timer = setTimeout(() => {
      searchPeople(typed)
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
  }, [typed, tab]);

  const suggest = () =>
    suggestPeople().then(
      (next) => {
        setSuggested(next);
        setFailed(false);
      },
      () => setFailed(true),
    );
  useEffect(() => {
    if (tab !== 'find' || suggested) return;
    let current = true;
    suggestPeople()
      .then((next) => current && setSuggested(next))
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [tab, suggested]);

  // Pulling down asks again: who follows whom, the suggestions or the search.
  const refresh = () =>
    tab === 'find' && !typed
      ? suggest()
      : tab === 'find'
      ? searchPeople(typed).then(
          (people) => {
            setFound(people);
            setFailed(false);
          },
          () => setFailed(true),
        )
      : refreshSocial();

  const known = (ids: string[]) => ids.map((id) => social.people[id]).filter((p): p is Friend => !!p);
  const list = tab === 'following' ? known(social.following) : tab === 'followers' ? known(social.followers) : found ?? [];
  const suggesting = tab === 'find' && !typed;
  const searching = tab === 'find' && (suggesting ? !suggested : found === null) && !failed;
  const nothingSuggested = !!suggested && !suggested.followBack.length && !suggested.mutual.length && !suggested.newcomers.length;

  const row = (person: Friend, subtitle?: string) => {
    const following = social.following.includes(person.id);
    return (
      <ListRow
        key={person.id}
        bare
        leading={<Avatar uri={person.avatarUri} name={person.name} size={44} />}
        title={person.name}
        subtitle={
          subtitle ??
          `@${person.handle}${followsMe(person.id) && tab !== 'followers' ? t().people.followsYou : ''}${nowReading(person.id)}`
        }
        onPress={() => router.push({ pathname: '/friend/[id]', params: { id: person.id } })}
        trailing={
          <Pressable
            accessibilityRole="button"
            onPress={() => void followOrAsk(person)}
            style={[styles.follow, following && styles.following]}
          >
            <Text variant="label" color={following ? 'text' : 'textOnAccent'}>
              {following ? t().people.followingButton : followsMe(person.id) ? t().people.followBack : t().people.follow}
            </Text>
          </Pressable>
        }
      />
    );
  };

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
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder={t().people.searchPlaceholder}
          autoCapitalize="none"
        />
      ) : null}

      {searching ? (
        <ActivityIndicator color={colors.textSecondary} />
      ) : failed ? (
        <EmptyState title={t().people.loadFailed} body={t().people.checkInternet} />
      ) : suggesting && suggested ? (
        nothingSuggested ? (
          social.following.length ? (
            <EmptyState title={t().people.allFollowed} body={t().people.allFollowedBody} />
          ) : (
            <EmptyState title={t().people.noReaders} body={t().people.noReadersBody} />
          )
        ) : (
          <>
            {suggested.followBack.length ? (
              <View style={styles.group}>
                <SectionHeader title={t().people.followBackTitle} />
                <View style={styles.list}>{suggested.followBack.map((person) => row(person))}</View>
              </View>
            ) : null}
            {suggested.mutual.length ? (
              <View style={styles.group}>
                <SectionHeader title={t().people.mutualTitle} />
                <View style={styles.list}>
                  {suggested.mutual.map(({ friend, via }) =>
                    row(friend, via.length ? t().people.followedBy(via[0].name, via.length - 1) : `@${friend.handle}`),
                  )}
                </View>
              </View>
            ) : null}
            {suggested.newcomers.length ? (
              <View style={styles.group}>
                <SectionHeader title={t().people.newcomers} />
                <View style={styles.list}>{suggested.newcomers.map((person) => row(person))}</View>
              </View>
            ) : null}
          </>
        )
      ) : list.length === 0 ? (
        tab === 'following' ? (
          <EmptyState title={t().people.noFollowing} body={t().people.noFollowingBody} />
        ) : tab === 'find' ? (
          <EmptyState title={t().people.noMatch} />
        ) : (
          <EmptyState title={t().people.noFollowers} />
        )
      ) : (
        <View style={styles.list}>{list.map((person) => row(person))}</View>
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
  group: {
    gap: spacing.sm,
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
