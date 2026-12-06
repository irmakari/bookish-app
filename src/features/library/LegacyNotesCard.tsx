import { View } from 'react-native';

import { Button, Card, showToast, Text } from '@/components/ui';
import { successFeedback } from '@/lib/haptics';
import { spacing, themed } from '@/theme';

import { legacyNotes, settleLegacyNotes, useLibrary } from './libraryStore';
import { t } from '@/i18n';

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
    showToast(share ? t().legacyNotes.shared : t().legacyNotes.kept);
  };

  return (
    <Card style={styles.card}>
      <Text variant="eyebrow" color="textSecondary">
        {t().legacyNotes.eyebrow}
      </Text>
      <Text variant="heading">{t().legacyNotes.title}</Text>
      <Text variant="small" color="textSecondary">
        {t().legacyNotes.body(count)}
      </Text>
      <View style={styles.actions}>
        <Button label={t().legacyNotes.share} onPress={() => answer(true)} />
        <Button variant="secondary" label={t().legacyNotes.keep} onPress={() => answer(false)} />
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
