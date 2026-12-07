import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, confirm, Icon, PageHeader, Screen, showToast, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { pickCoverPhoto } from '@/features/book/coverCrop';
import { removeFromLibrary, setOwnCover, useEntry } from '@/features/library/libraryStore';
import { StatusSheet } from '@/features/library/StatusSheet';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

import { PuzzleCounter } from './PuzzleCounter';

// A puzzle book's own page, in place of an open book: it is solved, not
// read. The cover in a card with what kind of book it is and how many
// puzzles it has, then the counter. Plan: docs/hobi-rafi.md.
export function PuzzleBookPage({ book }: { book: Book }) {
  const entry = useEntry(book.id);
  const [editing, setEditing] = useState(false);
  const s = t().hobby;
  const total = entry?.puzzles ?? book.puzzles ?? 0;
  const solved = Math.min(total, entry?.page ?? 0);
  const status = entry ? s.status[entry.status] : null;

  const changeCover = async (camera: boolean) => {
    const photo = await pickCoverPhoto(camera);
    if (!photo) return;
    setOwnCover(book.id, photo);
    showToast(t().book.coverIsYours);
  };

  const remove = async () => {
    const sure = await confirm(t().book.removeTitle, t().book.removeBody(book.title), t().common.remove);
    if (!sure) return;
    removeFromLibrary(book.id);
    showToast(t().book.removed);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={s.title} title={book.title} subtitle={book.author || undefined} />

      <View style={styles.card}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.fromGallery} onPress={() => changeCover(false)}>
          <BookCover book={book} width={104} />
          <View style={styles.coverBadge}>
            <Icon name="camera" size={14} color="textOnAccent" />
          </View>
        </Pressable>
        <View style={styles.side}>
          {entry?.puzzleKind ? (
            <Text variant="caption" color="textMuted">
              {s.kinds[entry.puzzleKind]}
            </Text>
          ) : null}
          <Text variant="heading">{s.count(total)}</Text>
          <Text variant="small" color="textSecondary">
            {s.left(total - solved)}
          </Text>
          {status ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={s.edit}
              onPress={() => setEditing(true)}
              style={({ pressed }) => [styles.status, pressed && styles.pressed]}
            >
              <Text variant="label">{status}</Text>
              <Icon name="chevronRight" size={14} color="textSecondary" />
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.counter}>
        <PuzzleCounter book={book} />
      </View>

      <View style={styles.buttons}>
        <Button size="sm" variant="secondary" icon="camera" label={s.takePhoto} onPress={() => changeCover(true)} style={styles.button} />
        <Button size="sm" variant="secondary" icon="edit" label={s.edit} onPress={() => setEditing(true)} style={styles.button} />
      </View>
      <Button size="sm" variant="quiet" label={t().book.removeFromShelf} onPress={remove} />

      <StatusSheet book={editing ? book : null} onClose={() => setEditing(false)} />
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
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.highlight,
  },
  coverBadge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  side: {
    flex: 1,
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  pressed: {
    opacity: 0.7,
  },
  counter: {
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  button: {
    flex: 1,
  },
}));
