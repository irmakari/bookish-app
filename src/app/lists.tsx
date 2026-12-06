import { router } from 'expo-router';
import { useEffect } from 'react';

import { BackButton, Button, PageHeader, Screen, Text } from '@/components/ui';
import { useLibrary } from '@/features/library/libraryStore';
import { ListLedge } from '@/features/lists/ListLedge';
import { refreshLists, useLists } from '@/features/lists/listStore';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// All of the reader's lists, each a glass ledge of covers.
export default function ListsScreen() {
  useLibrary();
  const { mine } = useLists();

  useEffect(() => {
    refreshLists();
  }, []);

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={t().lists.eyebrow}
        title={t().lists.mine}
        subtitle={mine.length ? t().lists.count(mine.length) : undefined}
      />
      <Button icon="plus" label={t().lists.newList} onPress={() => router.push('/list/new')} />
      {mine.length ? (
        mine.map((list) => <ListLedge key={list.id} list={list} />)
      ) : (
        <Text color="textSecondary">
          {t().lists.intro}
        </Text>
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
}));
