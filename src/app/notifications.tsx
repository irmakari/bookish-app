import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { BackButton, EmptyState, Icon, type IconName, ListGroup, ListRow, PageHeader, Screen, Text } from '@/components/ui';
import { type InboxItem, markInboxRead, type NotificationKind, refreshInbox, useInbox } from '@/features/notifications/inboxStore';
import { timeAgo } from '@/lib/dates';
import { colors, radii, spacing, themed, withAlpha } from '@/theme';

const ICONS: Record<NotificationKind, IconName> = {
  follow: 'addFriend',
  invite: 'flag',
  joined: 'flag',
  postit: 'pin',
  note: 'bookmark',
};

// What friends did, newest first: the ones that came since the last visit
// under "Yeni", the rest under "Daha önce". Opening the page reads them all.
export default function NotificationsScreen() {
  const { items, loaded } = useInbox();
  // Which were new when the page opened: they stay under "Yeni" for this
  // visit, though they are marked read at once.
  const [fresh, setFresh] = useState<number[]>([]);

  useEffect(() => {
    refreshInbox()
      .then(markInboxRead)
      .then((ids) => setFresh((before) => [...before, ...ids]));
  }, []);

  const isNew = (item: InboxItem) => !item.read || fresh.includes(item.id);
  const recent = items.filter(isNew);
  const earlier = items.filter((item) => !isNew(item));

  const row = (item: InboxItem) => (
    <ListRow
      key={item.id}
      title={item.title}
      subtitle={item.body}
      leading={
        <View style={styles.disc}>
          <Icon name={ICONS[item.kind] ?? 'bell'} size={18} color="accent" />
        </View>
      }
      trailing={
        <Text variant="caption" color="textMuted">
          {timeAgo(item.createdAt)}
        </Text>
      }
      onPress={item.path ? () => router.push(item.path as Href) : undefined}
    />
  );

  return (
    <Screen scroll onRefresh={refreshInbox} contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} title="Bildirimler" />
      {!items.length ? (
        loaded ? (
          <EmptyState
            title="Henüz bildirim yok"
            body="Biri seni takip edince, meydan okumaya çağırınca ya da post-it bırakınca burada görürsün."
          />
        ) : null
      ) : (
        <>
          {recent.length ? <ListGroup title="Yeni">{recent.map(row)}</ListGroup> : null}
          {earlier.length ? <ListGroup title="Daha önce">{earlier.map(row)}</ListGroup> : null}
        </>
      )}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
    paddingBottom: 120,
  },
  header: {
    marginTop: -spacing.md,
  },
  disc: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: withAlpha(colors.accent, 0.1),
  },
}));
