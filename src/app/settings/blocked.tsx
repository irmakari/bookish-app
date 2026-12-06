import { View } from 'react-native';

import { Avatar, BackButton, EmptyState, ListGroup, ListRow, PageHeader, Screen, Text } from '@/components/ui';
import { useFeedState, usePeople } from '@/features/feed/feedStore';
import { confirmUnblock } from '@/features/safety/SafetySheet';
import { spacing, themed } from '@/theme';

// The people the reader blocked, each with a way to undo it.
export default function BlockedScreen() {
  const social = useFeedState();
  usePeople(social.blocked);
  const people = social.blocked.map((id) => social.people[id] ?? { id, name: 'Bir okur', handle: '' });

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader title="Engellediklerin" subtitle="Engellediğin kişiyle birbirinizin paylaştıklarını görmezsiniz." />
      {people.length === 0 ? (
        <EmptyState title="Kimseyi engellemedin" body="Bir profilin, gönderinin ya da mesajın menüsünden engelleyebilirsin." />
      ) : (
        <ListGroup>
          {people.map((person) => (
            <ListRow
              key={person.id}
              leading={<Avatar uri={person.avatarUri} name={person.name} size={36} />}
              title={person.name}
              subtitle={person.handle ? `@${person.handle}` : undefined}
              chevron={false}
              accessibilityHint="Engeli kaldırmak için dokun"
              trailing={
                <View style={styles.trailing}>
                  <Text variant="label" color="accent">
                    Engeli kaldır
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
