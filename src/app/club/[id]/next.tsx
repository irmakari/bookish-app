import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, Button, EmptyState, PageHeader, Screen, showToast, Text } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import { BookPicker, deadlineFrom, DeadlinePicker } from '@/features/club/BookPicker';
import { clubById, isClubOwner, startNextBook, useClubs } from '@/features/club/clubStore';
import { successFeedback } from '@/lib/haptics';
import { spacing, themed } from '@/theme';

// The owner moves the club on: the book being read counts as read together,
// and the new one starts today.
export default function NextClubBookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const club = clubById(id, useClubs());
  const [book, setBook] = useState<Book | null>(null);
  const [days, setDays] = useState<number | null>(30);
  const [saving, setSaving] = useState(false);
  const before = club?.current ? bookById(club.current.bookId) : undefined;

  if (!club || !isClubOwner(club)) {
    return (
      <Screen contentStyle={styles.content}>
        <BackButton />
        <EmptyState title="Kitabı sadece kulübü kuran seçer" />
      </Screen>
    );
  }

  const save = async () => {
    if (!book) return;
    setSaving(true);
    try {
      await startNextBook(club.id, book, deadlineFrom(days));
      successFeedback();
      showToast('Yeni kitap başladı');
      router.back();
    } catch (error) {
      console.warn('Next book not started', (error as Error).message);
      showToast('Kaydedilemedi. İnternetini kontrol et.');
      setSaving(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow={club.name}
        title="Sıradaki kitap"
        subtitle={before ? `“${before.title}” birlikte okunanlara geçer, notları orada kalır.` : undefined}
      />

      <BookPicker picked={book} onPick={setBook} exclude={club.current?.bookId} />

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          Ne zamana kadar bitirelim?
        </Text>
        <DeadlinePicker days={days} onChange={setDays} />
      </View>

      <Button label="Başlayalım" onPress={save} loading={saving} disabled={!book || saving} />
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
