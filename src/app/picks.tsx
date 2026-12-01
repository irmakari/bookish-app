import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { BackButton, Button, Card, Chip, EmptyState, PageHeader, Screen, Section, Text } from '@/components/ui';
import { moodLabel } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { type Pick, pickFor, type PickMood } from '@/features/picks/picks';
import { tapFeedback } from '@/lib/haptics';
import { colors, spacing, themed } from '@/theme';

const moods: { value: PickMood; label: string }[] = [
  { value: 'huzunlu', label: moodLabel.huzunlu },
  { value: 'merak', label: moodLabel.merak },
  { value: 'hafif', label: moodLabel.hafif },
  { value: 'yogun', label: moodLabel.yogun },
  { value: 'komik', label: moodLabel.komik },
  { value: 'kisa', label: 'Kısa' },
];

// "What do you feel like reading?" The reader picks a mood and gets one
// book for it, drawn at random from the editors' picks; another tap draws
// another.
export default function PicksScreen() {
  const [mood, setMood] = useState<PickMood | null>(null);
  const [pick, setPick] = useState<Pick | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'none' | 'failed'>('idle');

  const draw = async (next: PickMood, not?: string) => {
    tapFeedback();
    setMood(next);
    setState('loading');
    try {
      const found = await pickFor(next, not);
      setPick(found);
      setState(found ? 'idle' : 'none');
    } catch {
      setPick(null);
      setState('failed');
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow="Kararsız kaldıysan"
        title="Ne okumak istersin?"
        subtitle="Bir ruh hali seç, editörlerin seçtiklerinden sana bir kitap çekelim."
      />

      <Section title="Ruh hali">
        <View style={styles.moods}>
          {moods.map((option) => (
            <Chip key={option.value} label={option.label} selected={mood === option.value} onPress={() => draw(option.value)} />
          ))}
        </View>
      </Section>

      {state === 'loading' ? (
        <ActivityIndicator color={colors.textSecondary} style={styles.loading} />
      ) : state === 'none' ? (
        <EmptyState title="Bu ruh haline kitap kalmadı" body="Uygun kitapların hepsi zaten rafında. Başka bir ruh hali dene." />
      ) : state === 'failed' ? (
        <EmptyState
          title="Öneriler yüklenemedi"
          body="İnternetini kontrol edip yeniden dene."
          action={mood ? { label: 'Yeniden dene', onPress: () => draw(mood) } : undefined}
        />
      ) : pick && mood ? (
        <Card style={styles.pick}>
          <BookCover book={pick.book} width={132} />
          <View style={styles.pickText}>
            <Text variant="bookTitle" align="center">
              {pick.book.title}
            </Text>
            <Text color="textSecondary" align="center">
              {pick.book.author}
            </Text>
            {pick.note ? (
              <Text variant="hand" color="textSecondary" align="center" style={styles.note}>
                {pick.note}
              </Text>
            ) : null}
          </View>
          <View style={styles.actions}>
            <Button label="Kitaba bak" onPress={() => router.push({ pathname: '/book/[id]', params: { id: pick.book.id } })} />
            <Button variant="quiet" label="Başka bir tane" onPress={() => draw(mood, pick.book.id)} />
          </View>
        </Card>
      ) : (
        <EmptyState title="Önce bir ruh hali seç" body="Hüzünlü mü, hafif mi? Seçtiğin an bir kitap çıkar." />
      )}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  moods: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  loading: {
    paddingVertical: spacing.xxl,
  },
  pick: {
    alignItems: 'center',
    gap: spacing.lg,
    paddingTop: spacing.xl,
  },
  pickText: {
    alignSelf: 'stretch',
    gap: spacing.xs,
  },
  note: {
    marginTop: spacing.sm,
  },
  actions: {
    alignSelf: 'stretch',
    gap: spacing.xs,
  },
}));
