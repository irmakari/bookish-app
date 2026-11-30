import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Avatar, Icon, Text } from '@/components/ui';
import { pageNotes } from '@/data/feed';
import { bookViewById, useLibrary } from '@/features/library/libraryStore';
import { BookCover } from '@/features/book/BookCover';
import { tapFeedback } from '@/lib/haptics';
import { genitive } from '@/lib/turkish';
import { colors, radii, spacing, themed } from '@/theme';

// Friends' notes on the book you are reading, pinned to the page they were
// written at. The ones further on than you stay sealed until you get there.
export function PageNotes() {
  useLibrary();
  const { notes } = pageNotes;
  // The reader's own bookmark, so notes open as they read.
  const book = bookViewById(pageNotes.book.id) ?? pageNotes.book;
  const page = book.page ?? 0;
  const open = notes.filter((note) => note.page <= page);
  const sealed = notes.filter((note) => note.page > page);
  const next = sealed[0];
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? open : open.slice(-2);

  return (
    <View style={styles.card}>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })}
        style={styles.head}
      >
        <BookCover book={book} width={44} />
        <View style={styles.headText}>
          <Text variant="eyebrow" color="heroTextSecondary">
            {book.status === 'read' ? 'Bitirdin · tüm notlar açık' : `Şu an sayfa ${page}`}
          </Text>
          <Text variant="bookTitleSmall" color="heroText">
            {book.title}
          </Text>
          <Text variant="small" color="heroTextSecondary">
            {sealed.length ? `${open.length} not açık · ${sealed.length} not ilerde seni bekliyor` : `${open.length} arkadaş notu`}
          </Text>
        </View>
      </Pressable>

      <View style={styles.notes}>
        {open.length > shown.length ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tapFeedback();
              setExpanded(true);
            }}
          >
            <Text variant="label" color="heroTextSecondary">
              Önceki {open.length - shown.length} notu göster
            </Text>
          </Pressable>
        ) : null}
        {shown.map((note) => (
          <View key={note.friend.id + note.page} style={styles.note}>
            <Avatar name={note.friend.name} size={32} />
            <View style={styles.noteBody}>
              <View style={styles.noteMeta}>
                <Text variant="label">{note.friend.name}</Text>
                <Text variant="hand" color="textSecondary" style={styles.page}>
                  s. {note.page}
                </Text>
              </View>
              <Text variant="small">{note.text}</Text>
            </View>
          </View>
        ))}

        {sealed.slice(0, 1).map((note) => (
          <View key={note.friend.id + note.page} style={[styles.note, styles.sealed]}>
            <Avatar name={note.friend.name} size={32} />
            <View style={styles.noteBody}>
              <View style={styles.noteMeta}>
                <Text variant="label" color="textSecondary">
                  {note.friend.name}
                </Text>
                <View style={styles.lockTag}>
                  <Icon name="lock" size={12} color="textSecondary" strokeWidth={1.75} />
                  <Text variant="caption" color="textSecondary">
                    s. {note.page} · kilitli
                  </Text>
                </View>
              </View>
              {/* The words are not shown, only their shape. */}
              <View style={styles.redacted}>
                <View style={[styles.line, { width: '92%' }]} />
                <View style={[styles.line, { width: `${40 + (note.text.length % 40)}%` }]} />
              </View>
            </View>
          </View>
        ))}
      </View>

      {sealed.length > 1 ? (
        <View style={styles.more}>
          <View style={styles.faces}>
            {sealed.slice(1).map((note, index) => (
              <View key={note.friend.id + note.page} style={[styles.face, index > 0 && styles.faceOverlap]}>
                <Text variant="caption" color="textSecondary">
                  {note.friend.name.charAt(0)}
                </Text>
              </View>
            ))}
          </View>
          <Text variant="small" color="heroTextSecondary" style={styles.moreText}>
            {sealed.length - 1} not daha ilerdeki sayfalarda kilitli
          </Text>
        </View>
      ) : null}

      {next ? (
        <Text variant="small" color="heroTextSecondary" align="center">
          {next.page - page} sayfa sonra {genitive(next.friend.name)} notu açılacak
        </Text>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  card: {
    gap: spacing.lg,
    padding: spacing.xl - 4,
    borderRadius: radii.frame,
    backgroundColor: colors.hero,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  headText: {
    flex: 1,
    gap: 2,
  },
  notes: {
    gap: spacing.sm,
  },
  note: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  sealed: {
    opacity: 0.7,
  },
  noteBody: {
    flex: 1,
    gap: 2,
  },
  noteMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  page: {
    fontSize: 17,
    lineHeight: 18,
  },
  lockTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  more: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  faces: {
    flexDirection: 'row',
  },
  face: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.hero,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faceOverlap: {
    marginLeft: -10,
  },
  moreText: {
    flex: 1,
  },
  redacted: {
    gap: 6,
    paddingTop: 6,
  },
  line: {
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
  },
}));
