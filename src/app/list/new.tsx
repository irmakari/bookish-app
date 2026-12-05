import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, confirm, ListGroup, ListRow, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import { glass, visibilityIcon } from '@/features/lists/ListLedge';
import { createList, deleteList, type ListColor, listById, listColorLabel, listColors, updateList, useLists } from '@/features/lists/listStore';
import type { LibraryVisibility } from '@/features/profile/profileStore';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';

const visibilities: { value: LibraryVisibility; label: string; detail: string }[] = [
  { value: 'private', label: 'Yalnızca ben', detail: 'Listeyi kimse görmez' },
  { value: 'friends', label: 'Arkadaşlarım', detail: 'Karşılıklı takipleştiğin kişiler görür' },
  { value: 'public', label: 'Herkes', detail: 'Bookish’te giriş yapan herkes görür' },
];

// Starts a reading list, or changes one (`?id=`): its name, a few words,
// the tint of its glass and who can see it.
export default function ListFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const state = useLists();
  const existing = id ? listById(id, state) : undefined;
  const [title, setTitle] = useState(existing?.title ?? '');
  const [about, setAbout] = useState(existing?.about ?? '');
  const [color, setColor] = useState<ListColor>(existing?.color ?? 'oak');
  const [visibility, setVisibility] = useState<LibraryVisibility>(existing?.visibility ?? 'private');
  const [saving, setSaving] = useState(false);

  const changed =
    title.trim() !== (existing?.title ?? '') ||
    about.trim() !== (existing?.about ?? '') ||
    color !== (existing?.color ?? 'oak') ||
    visibility !== (existing?.visibility ?? 'private');
  const allowLeave = useConfirmLeave(changed && title.trim().length > 0, {
    title: existing ? 'Değişiklikler kaydedilmedi' : 'Liste kurulmadı',
    message: 'Yazdıkların silinecek.',
    confirmLabel: 'Çık',
  });

  const save = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      if (existing) {
        await updateList(existing.id, { title, about, color, visibility });
        successFeedback();
        allowLeave();
        goBack();
      } else {
        const made = await createList({ title, about, color, visibility });
        successFeedback();
        allowLeave();
        router.replace({ pathname: '/list/[id]', params: { id: made } });
      }
    } catch {
      showToast('Liste kaydedilemedi. İnternetini kontrol et.');
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm('Liste silinsin mi?', 'Liste ve içindeki notlar silinir. Kitaplar rafında kalır.', 'Sil'))) return;
    try {
      allowLeave();
      await deleteList(existing.id);
      router.dismissTo('/lists');
    } catch {
      showToast('Silinemedi. İnternetini kontrol et.');
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow="Okuma listesi" title={existing ? 'Listeyi düzenle' : 'Yeni liste'} />

      <TextField label="Adı" value={title} onChangeText={setTitle} placeholder="Hayatımı değiştirenler" maxLength={60} />
      <TextField
        label="Birkaç söz (isteğe bağlı)"
        value={about}
        onChangeText={setAbout}
        placeholder="Neden bu kitaplar?"
        maxLength={200}
        multiline
      />

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          Raf rengi
        </Text>
        <View style={styles.swatches}>
          {listColors.map((each) => (
            <Pressable
              key={each}
              accessibilityRole="button"
              accessibilityLabel={listColorLabel[each]}
              accessibilityState={{ selected: color === each }}
              onPress={() => {
                tapFeedback();
                setColor(each);
              }}
              style={[styles.swatch, color === each && styles.swatchOn]}
            >
              <View style={[styles.glass, { backgroundColor: glass[each].face, borderColor: glass[each].edge }]} />
              <Text variant="caption" color={color === each ? 'text' : 'textSecondary'}>
                {listColorLabel[each]}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          Kimler görebilir
        </Text>
        <ListGroup>
          {visibilities.map((each) => (
            <ListRow
              key={each.value}
              leading={visibilityIcon[each.value]}
              title={each.label}
              subtitle={each.detail}
              selected={visibility === each.value}
              onPress={() => setVisibility(each.value)}
            />
          ))}
        </ListGroup>
      </View>

      <Button label={existing ? 'Kaydet' : 'Listeyi kur'} onPress={save} loading={saving} disabled={!title.trim() || saving} />
      {existing ? <Button variant="quiet" label="Listeyi sil" onPress={remove} /> : null}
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
  section: {
    gap: spacing.sm,
  },
  swatches: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  swatch: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  swatchOn: {
    borderColor: colors.text,
    backgroundColor: colors.surface,
  },
  glass: {
    width: 52,
    height: 18,
    borderRadius: 4,
    borderWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.6)',
  },
}));
