import { router } from 'expo-router';
import { View } from 'react-native';

import { Card, CardHeader, Icon, Text } from '@/components/ui';
import { useLibrary } from '@/features/library/libraryStore';
import { spacing, themed } from '@/theme';

import { glass, listBooks } from './ListLedge';
import { useLists } from './listStore';

const SHOWN = 3;

// The reader's lists on their profile, kept short: their names, each by a
// sliver of its glass. The ledges themselves are on the Listelerim page.
export function ListsCard() {
  useLibrary();
  const { mine } = useLists();
  return (
    <Card onPress={() => router.push('/lists')} accessibilityLabel="Listelerim">
      <CardHeader
        kicker="Kitaplarını grupla"
        title="Listelerim"
        trailing={
          <View style={styles.more}>
            {mine.length ? (
              <Text variant="caption" color="textSecondary">
                {mine.length} liste
              </Text>
            ) : null}
            <Icon name="chevronRight" size={18} color="textMuted" />
          </View>
        }
      />
      {mine.length ? (
        <View style={styles.rows}>
          {mine.slice(0, SHOWN).map((list) => (
            <View key={list.id} style={styles.row}>
              <View style={[styles.glass, { backgroundColor: glass[list.color].face, borderColor: glass[list.color].edge }]} />
              <Text variant="label" numberOfLines={1} style={styles.title}>
                {list.title}
              </Text>
              <Text variant="caption" color="textMuted">
                {listBooks(list).length} kitap
              </Text>
            </View>
          ))}
          {mine.length > SHOWN ? (
            <Text variant="caption" color="textSecondary">
              ve {mine.length - SHOWN} liste daha
            </Text>
          ) : null}
        </View>
      ) : (
        <Text variant="small" color="textSecondary">
          “Hayatımı değiştirenler”, “Bu yaz” gibi listeler kur; her biri bir cam rafta durur.
        </Text>
      )}
    </Card>
  );
}

const styles = themed(() => ({
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rows: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  glass: {
    width: 28,
    height: 10,
    borderRadius: 3,
    borderWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.6)',
  },
  title: {
    flex: 1,
  },
}));
