import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { BackButton, EmptyState, Icon, type IconName, ListGroup, ListRow, PageHeader, Screen, Text } from '@/components/ui';
import { type InboxItem, markInboxRead, type NotificationKind, refreshInbox, useInbox } from '@/features/notifications/inboxStore';
import { openPathFor } from '@/features/notifications/openPath';
import { t } from '@/i18n';
import { timeAgo } from '@/lib/dates';
import { colors, radii, spacing, themed, withAlpha } from '@/theme';

const ICONS: Record<NotificationKind, IconName> = {
  follow: 'addFriend',
  invite: 'flag',
  joined: 'flag',
  postit: 'pin',
  note: 'bookmark',
  reply: 'comment',
};

// What friends did, newest first: the ones that came since the last visit
// under "Yeni", the rest under "Daha önce". Opening the page reads them all.
export default function NotificationsScreen() {
  const { items, loaded } = useInbox();
  // Which were new when the page opened: they stay under "Yeni" for this
  // visit, though they are marked read at once.
  const [fresh, setFresh] = useState<number[]>([]);

  // On opening and on every pull: what came in is read, and stays under
  // "Yeni" for this visit.
  const refresh = () =>
    refreshInbox()
      .then(markInboxRead)
      .then((ids) => setFresh((before) => [...before, ...ids]));
  useEffect(() => {
    refresh();
  }, []);

  const isNew = (item: InboxItem) => !item.read || fresh.includes(item.id);
  const recent = items.filter(isNew);
  const earlier = items.filter((item) => !isNew(item));

  const open = (item: InboxItem) => {
    const path = openPathFor(item.kind, item.path);
    if (path) router.push(path as Href);
  };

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
      onPress={openPathFor(item.kind, item.path) ? () => open(item) : undefined}
    />
  );

  return (
    <Screen scroll onRefresh={refresh} contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} title={t().inbox.title} />
      {!items.length ? (
        loaded ? (
          <EmptyState
            title={t().inbox.emptyTitle}
            body={t().inbox.emptyBody}
          />
        ) : (
          <ActivityIndicator color={colors.textSecondary} />
        )
      ) : (
        <>
          {recent.length ? <ListGroup plain title={t().inbox.fresh}>{recent.map(row)}</ListGroup> : null}
          {earlier.length ? <ListGroup plain title={t().inbox.earlier}>{earlier.map(row)}</ListGroup> : null}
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
