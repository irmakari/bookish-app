import { View } from 'react-native';

import { Button, Card, showToast, Text } from '@/components/ui';
import { successFeedback } from '@/lib/haptics';
import { spacing, themed } from '@/theme';

import { legacyNotes, settleLegacyNotes, useLibrary } from './libraryStore';

// Asked once, of readers whose notes were written before notes became
// private by default: should friends keep reading them? Gone once answered,
// on every phone, because the answer lives on the notes themselves. With no
// answer the notes stay private (docs/rls-onerisi.md, 3.6).
export function LegacyNotesCard() {
  useLibrary();
  const count = legacyNotes().length;
  if (!count) return null;

  const answer = (share: boolean) => {
    settleLegacyNotes(share);
    successFeedback();
    showToast(share ? 'Eski notların arkadaşlarınla paylaşılıyor' : 'Eski notların yalnızca sende');
  };

  return (
    <Card style={styles.card}>
      <Text variant="eyebrow" color="textSecondary">
        Not gizliliği
      </Text>
      <Text variant="heading">Eski notların ne olsun?</Text>
      <Text variant="small" color="textSecondary">
        {count === 1 ? 'Yazdığın bir not' : `Yazdığın ${count} not`} şimdiye kadar takip edenlerine açıktı. Yeni notlar
        artık yalnızca sende başlıyor; istersen her notu ayrı ayrı paylaşırsın. Paylaşılan notları yalnızca karşılıklı
        takipleştiğin arkadaşların, o sayfaya geldiklerinde görür.
      </Text>
      <View style={styles.actions}>
        <Button label="Arkadaşlarımla paylaşmaya devam et" onPress={() => answer(true)} />
        <Button variant="secondary" label="Gizli tut" onPress={() => answer(false)} />
      </View>
    </Card>
  );
}

const styles = themed(() => ({
  card: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
}));
