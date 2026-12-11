import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, Button, EmptyState, PageHeader, Screen, showToast, Text } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import { BookPicker, deadlineFrom, DeadlinePicker } from '@/features/club/BookPicker';
import { clubById, isClubOwner, startNextBook, useClubs } from '@/features/club/clubStore';
import { successFeedback } from '@/lib/haptics';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';
import { suspendedOr } from '@/features/safety/suspension';

// The owner moves the club on: the book being read counts as read together,
// and the new one starts today.
export default function NextClubBookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const club = clubById(id, useClubs());
  const [book, setBook] = useState<Book | null>(null);
  const [endsOn, setEndsOn] = useState<string | undefined>(() => deadlineFrom(30));
  const [saving, setSaving] = useState(false);
  const before = club?.current ? bookById(club.current.bookId) : undefined;

  if (!club || !isClubOwner(club)) {
    return (
      <Screen contentStyle={styles.content}>
        <BackButton />
        <EmptyState title={t().club.ownerPicks} />
      </Screen>
    );
  }

  const save = async () => {
    if (!book) return;
    setSaving(true);
    try {
      await startNextBook(club.id, book, endsOn);
      successFeedback();
      showToast(t().club.newBookStarted);
      router.back();
    } catch (error) {
      console.warn('Next book not started', (error as Error).message);
      showToast(suspendedOr(error as Error, t().club.saveFailed));
      setSaving(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={club.name}
        title={t().club.nextBook}
        subtitle={before ? t().club.movesToPast(before.title) : undefined}
      />

      <BookPicker picked={book} onPick={setBook} exclude={club.current?.bookId} />

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          {t().club.deadline}
        </Text>
        <DeadlinePicker value={endsOn} onChange={setEndsOn} />
      </View>

      <Button label={t().club.letsStart} onPress={save} loading={saving} disabled={!book || saving} />
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  header: {
    marginTop: -spacing.md,
  },
  section: {
    gap: spacing.sm,
  },
}));
