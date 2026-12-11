import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, confirm, ListGroup, ListRow, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import { glass, visibilityIcon } from '@/features/lists/ListLedge';
import { createList, deleteList, type ListColor, listById, listColorLabel, listColors, updateList, useLists } from '@/features/lists/listStore';
import type { LibraryVisibility } from '@/features/profile/profileStore';
import { hasBlockedWord } from '@/lib/contentFilter';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';
import { suspendedOr } from '@/features/safety/suspension';

const visibilities: LibraryVisibility[] = ['private', 'friends', 'public'];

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
    title: existing ? t().confirm.leaveTitle : t().lists.notMade,
    message: t().lists.willBeLost,
    confirmLabel: t().confirm.leave,
  });

  const save = async () => {
    if (!title.trim()) return;
    if (hasBlockedWord(title, about)) return showToast(t().common.notAllowed);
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
    } catch (error) {
      showToast(suspendedOr(error as Error, t().lists.saveFailed));
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    if (!(await confirm(t().lists.deleteTitle, t().lists.deleteMessage, t().common.delete))) return;
    try {
      allowLeave();
      await deleteList(existing.id);
      router.dismissTo('/lists');
    } catch {
      showToast(t().lists.deleteFailed);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={t().lists.readingList} title={existing ? t().lists.edit : t().lists.newList} />

      <TextField label={t().lists.name} value={title} onChangeText={setTitle} placeholder={t().lists.namePlaceholder} maxLength={60} />
      <TextField
        label={t().lists.about}
        value={about}
        onChangeText={setAbout}
        placeholder={t().lists.aboutPlaceholder}
        maxLength={200}
        multiline
      />

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          {t().lists.colour}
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
          {t().lists.whoCanSee}
        </Text>
        <ListGroup>
          {visibilities.map((each) => (
            <ListRow
              key={each}
              leading={visibilityIcon[each]}
              title={t().lists.who[each].label}
              subtitle={t().lists.who[each].detail}
              selected={visibility === each}
              onPress={() => setVisibility(each)}
            />
          ))}
        </ListGroup>
      </View>

      <Button label={existing ? t().common.save : t().lists.make} onPress={save} loading={saving} disabled={!title.trim() || saving} />
      {existing ? <Button variant="quiet" label={t().lists.delete} onPress={remove} /> : null}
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
