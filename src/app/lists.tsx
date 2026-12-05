import { router } from 'expo-router';
import { useEffect } from 'react';

import { BackButton, Button, PageHeader, Screen, Text } from '@/components/ui';
import { useLibrary } from '@/features/library/libraryStore';
import { ListLedge } from '@/features/lists/ListLedge';
import { refreshLists, useLists } from '@/features/lists/listStore';
import { spacing, themed } from '@/theme';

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
        eyebrow="Okuma listeleri"
        title="Listelerim"
        subtitle={mine.length ? `${mine.length} liste` : undefined}
      />
      <Button icon="plus" label="Yeni liste" onPress={() => router.push('/list/new')} />
      {mine.length ? (
        mine.map((list) => <ListLedge key={list.id} list={list} />)
      ) : (
        <Text color="textSecondary">
          Kitapları istediğin gibi grupla: “Hayatımı değiştirenler”, “Bu yaz”, “Yağmurlu günler için”. Her listeyi yalnızca
          sen, arkadaşların ya da herkes görebilir; yeni listeler önce yalnızca sende.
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
