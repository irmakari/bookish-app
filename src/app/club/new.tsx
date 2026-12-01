import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, Icon, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { BookPicker, deadlineFrom, DeadlinePicker } from '@/features/club/BookPicker';
import { clubColors, createClub } from '@/features/club/clubStore';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { useConfirmLeave } from '@/lib/navigation';
import { radii, spacing, themed } from '@/theme';

export default function NewClubScreen() {
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [color, setColor] = useState(clubColors[0]);
  const [book, setBook] = useState<Book | null>(null);
  const [days, setDays] = useState<number | null>(30);
  const [saving, setSaving] = useState(false);
  const ready = name.trim().length > 0 && !!book;
  const dirty = name.trim().length > 0 || about.trim().length > 0 || !!book;
  const allowLeave = useConfirmLeave(dirty, {
    title: 'Kulüp kurulmadı',
    message: 'Yazdıkların silinecek.',
    confirmLabel: 'Çık',
  });

  const save = async () => {
    if (!book || !ready) return;
    setSaving(true);
    try {
      const id = await createClub({ name, about, color, book, endsOn: deadlineFrom(days) });
      successFeedback();
      allowLeave();
      router.replace({ pathname: '/club/[id]', params: { id } });
    } catch (error) {
      console.warn('Club not made', (error as Error).message);
      showToast('Kulüp kurulamadı. İnternetini kontrol et.');
      setSaving(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow="Birlikte okuyun" title="Kulüp kur" />

      <TextField label="Kulübün adı" value={name} onChangeText={setName} placeholder="Pazar Okurları" maxLength={40} />
      <TextField
        label="Birkaç söz (isteğe bağlı)"
        value={about}
        onChangeText={setAbout}
        placeholder="Ayda bir kitap, sonunda kahve."
        maxLength={200}
        multiline
      />

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          Renk
        </Text>
        <View style={styles.swatches}>
          {clubColors.map((option) => (
            <Pressable
              key={option}
              accessibilityRole="radio"
              accessibilityState={{ selected: option === color }}
              accessibilityLabel={`Renk ${option}`}
              onPress={() => {
                tapFeedback();
                setColor(option);
              }}
              style={[styles.swatch, { backgroundColor: option }]}
            >
              {option === color ? <Icon name="check" size={18} color="textOnAccent" strokeWidth={2.25} /> : null}
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          İlk kitap
        </Text>
        <BookPicker picked={book} onPick={setBook} />
      </View>

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          Ne zamana kadar bitirelim?
        </Text>
        <DeadlinePicker days={days} onChange={setDays} />
      </View>

      <Button label="Kulübü kur" onPress={save} loading={saving} disabled={!ready || saving} />
      <Text variant="small" color="textSecondary" align="center">
        Kurduktan sonra bir davet linki paylaşırsın. Kulübü sadece katılanlar görür.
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
  swatches: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
