import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { BackButton, Button, Card, Chip, EmptyState, PageHeader, Screen, Section, Text } from '@/components/ui';
import { moodLabel } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { type Pick, pickFor, type PickMood } from '@/features/picks/picks';
import { tapFeedback } from '@/lib/haptics';
import { colors, spacing, themed } from '@/theme';
import { t } from '@/i18n';

const moods: PickMood[] = ['huzunlu', 'merak', 'hafif', 'yogun', 'komik', 'kisa'];
const pickLabel = (mood: PickMood) => (mood === 'kisa' ? t().picks.short : moodLabel[mood]);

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
        eyebrow={t().picks.eyebrow}
        title={t().picks.title}
        subtitle={t().picks.subtitle}
      />

      <Section title={t().picks.mood}>
        <View style={styles.moods}>
          {moods.map((option) => (
            <Chip key={option} label={pickLabel(option)} selected={mood === option} onPress={() => draw(option)} />
          ))}
        </View>
      </Section>

      {state === 'loading' ? (
        <ActivityIndicator color={colors.textSecondary} style={styles.loading} />
      ) : state === 'none' ? (
        <EmptyState title={t().picks.noneLeft} body={t().picks.noneLeftBody} />
      ) : state === 'failed' ? (
        <EmptyState
          title={t().picks.failed}
          body={t().picks.failedBody}
          action={mood ? { label: t().picks.retry, onPress: () => draw(mood) } : undefined}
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
            <Button label={t().picks.seeBook} onPress={() => router.push({ pathname: '/book/[id]', params: { id: pick.book.id } })} />
            <Button variant="quiet" label={t().picks.another} onPress={() => draw(mood, pick.book.id)} />
          </View>
        </Card>
      ) : (
        <EmptyState title={t().picks.pickFirst} body={t().picks.pickFirstBody} />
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
