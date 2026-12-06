import { View } from 'react-native';

import { Avatar, BackButton, EmptyState, ListGroup, ListRow, PageHeader, Screen, Text } from '@/components/ui';
import { useFeedState, usePeople } from '@/features/feed/feedStore';
import { confirmUnblock } from '@/features/safety/SafetySheet';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// The people the reader blocked, each with a way to undo it.
export default function BlockedScreen() {
  const social = useFeedState();
  const s = t().blocked;
  usePeople(social.blocked);
  const people = social.blocked.map((id) => social.people[id] ?? { id, name: t().common.someone, handle: '' });

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader title={s.title} subtitle={s.subtitle} />
      {people.length === 0 ? (
        <EmptyState title={s.emptyTitle} body={s.emptyBody} />
      ) : (
        <ListGroup>
          {people.map((person) => (
            <ListRow
              key={person.id}
              leading={<Avatar uri={person.avatarUri} name={person.name} size={36} />}
              title={person.name}
              subtitle={person.handle ? `@${person.handle}` : undefined}
              chevron={false}
              accessibilityHint={s.hint}
              trailing={
                <View style={styles.trailing}>
                  <Text variant="label" color="accent">
                    {s.unblock}
                  </Text>
                </View>
              }
              onPress={() => void confirmUnblock(person)}
            />
          ))}
        </ListGroup>
      )}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  trailing: {
    paddingLeft: spacing.sm,
  },
}));
