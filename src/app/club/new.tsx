import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, Button, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { BookPicker, deadlineFrom, DeadlinePicker } from '@/features/club/BookPicker';
import { createClub, MAX_SEATS } from '@/features/club/clubStore';
import { SeatPicker } from '@/features/club/SeatPicker';
import { hasBlockedWord } from '@/lib/contentFilter';
import { successFeedback } from '@/lib/haptics';
import { useConfirmLeave } from '@/lib/navigation';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

export default function NewClubScreen() {
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [book, setBook] = useState<Book | null>(null);
  const [endsOn, setEndsOn] = useState<string | undefined>(() => deadlineFrom(30));
  const [seats, setSeats] = useState(MAX_SEATS);
  const [saving, setSaving] = useState(false);
  const ready = name.trim().length > 0 && !!book;
  const dirty = name.trim().length > 0 || about.trim().length > 0 || !!book;
  const allowLeave = useConfirmLeave(dirty, {
    title: t().club.newLeaveTitle,
    message: t().club.newLeaveBody,
    confirmLabel: t().manual.leave,
  });

  const save = async () => {
    if (!book || !ready) return;
    if (hasBlockedWord(name, about)) return showToast(t().common.notAllowed);
    setSaving(true);
    try {
      const id = await createClub({ name, about, book, endsOn, seats });
      successFeedback();
      allowLeave();
      router.replace({ pathname: '/club/[id]', params: { id } });
    } catch (error) {
      console.warn('Club not made', (error as Error).message);
      showToast(t().club.createFailed);
      setSaving(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={t().clubs.eyebrow} title={t().clubs.create} />

      <TextField label={t().club.name} value={name} onChangeText={setName} placeholder={t().club.namePlaceholder} maxLength={40} />
      <TextField
        label={t().club.about}
        value={about}
        onChangeText={setAbout}
        placeholder={t().club.aboutPlaceholder}
        maxLength={200}
        multiline
      />

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          {t().club.firstBook}
        </Text>
        <BookPicker picked={book} onPick={setBook} />
      </View>

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          {t().club.deadline}
        </Text>
        <DeadlinePicker value={endsOn} onChange={setEndsOn} />
      </View>

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          {t().club.seats}
        </Text>
        <SeatPicker value={seats} onChange={setSeats} />
      </View>

      <Button label={t().club.create} onPress={save} loading={saving} disabled={!ready || saving} />
      <Text variant="small" color="textSecondary" align="center">
        {t().club.createNote}
      </Text>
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
