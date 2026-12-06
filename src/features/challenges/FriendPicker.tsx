import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, Button, Icon, SearchField, Text } from '@/components/ui';
import type { Friend } from '@/data/feed';
import { isFriend, useFeedState, usePeople } from '@/features/feed/feedStore';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

// Friends who can be asked into a challenge: readers who follow each other.
export function useChallengeFriends(): Friend[] {
  const social = useFeedState();
  const ids = social.following.filter((id) => isFriend(id, social) && !social.blocked.includes(id));
  usePeople(ids);
  return ids
    .map((id) => social.people[id])
    .filter((friend): friend is Friend => !!friend)
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}

type FriendPickerProps = {
  friends: Friend[];
  selected: string[];
  onChange: (ids: string[]) => void;
  // Friends already in or already asked, with what to say: shown ticked and greyed.
  taken?: Record<string, string>;
};

// Friends to tick, with a search once the list is long.
export function FriendPicker({ friends, selected, onChange, taken = {} }: FriendPickerProps) {
  const [query, setQuery] = useState('');
  const needle = query.trim().replace(/^@/, '').toLocaleLowerCase('tr-TR');
  const shown = needle
    ? friends.filter(
        (friend) =>
          friend.name.toLocaleLowerCase('tr-TR').includes(needle) || friend.handle.toLocaleLowerCase('tr-TR').includes(needle),
      )
    : friends;

  if (!friends.length) {
    return (
      <View style={styles.none}>
        <Text variant="small" color="textSecondary">
          Henüz karşılıklı takipleştiğin biri yok. Yalnız başlayabilir, sonra davet kodunu paylaşabilirsin.
        </Text>
        <Button variant="secondary" size="sm" label="Okur bul" onPress={() => router.push({ pathname: '/people', params: { tab: 'find' } })} />
      </View>
    );
  }

  const toggle = (id: string) => {
    tapFeedback();
    onChange(selected.includes(id) ? selected.filter((each) => each !== id) : [...selected, id]);
  };

  return (
    <View style={styles.root}>
      {friends.length > 6 ? <SearchField value={query} onChangeText={setQuery} placeholder="İsim ya da @kullanıcı" /> : null}
      {shown.map((friend) => {
        const already = taken[friend.id];
        const on = !!already || selected.includes(friend.id);
        return (
          <Pressable
            key={friend.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!on, disabled: !!already }}
            accessibilityLabel={`${friend.name}${already ? `, ${already}` : ''}`}
            disabled={!!already}
            onPress={() => toggle(friend.id)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed, already && styles.already]}
          >
            <Avatar uri={friend.avatarUri} name={friend.name} size={40} />
            <View style={styles.text}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {friend.name}
              </Text>
              <Text variant="caption" color="textSecondary" numberOfLines={1}>
                {already || `@${friend.handle}`}
              </Text>
            </View>
            <View style={[styles.check, on && styles.checkOn]}>
              {on ? <Icon name="check" size={14} color="textOnAccent" strokeWidth={2.5} /> : null}
            </View>
          </Pressable>
        );
      })}
      {needle && !shown.length ? (
        <Text variant="small" color="textSecondary">
          Bu adla bir arkadaşın yok.
        </Text>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.sm,
  },
  none: {
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  pressed: {
    opacity: 0.7,
  },
  already: {
    opacity: 0.5,
  },
  text: {
    flex: 1,
    gap: 2,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
  },
}));
