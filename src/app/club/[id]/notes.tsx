import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, BackButton, confirm, EmptyState, Icon, PageHeader, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { clubLineAhead } from '@/features/club/clubSpoiler';
import {
  addClubNote,
  clubById,
  deleteClubNote,
  notesFor,
  pageOf,
  refreshNotes,
  useClubs,
} from '@/features/club/clubStore';
import { useLibrary } from '@/features/library/libraryStore';
import { SafetySheet, type SafetyTarget } from '@/features/safety/SafetySheet';
import { useComposer } from '@/lib/composer';
import { tapFeedback } from '@/lib/haptics';
import { sendOnEnter, useKeyboardVisible } from '@/lib/keyboard';
import { colors, radii, spacing, themed, typography } from '@/theme';
import { t } from '@/i18n';

// The club's talk about its book, page by page. A note written further on
// than the reader is stays sealed until they reach that page. With `book`, a
// book the club has finished: its notes to read back, nothing more to add.
export default function ClubNotesScreen() {
  const { id, book: pastId } = useLocalSearchParams<{ id: string; book?: string }>();
  const state = useClubs();
  const library = useLibrary();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const list = useRef<ScrollView>(null);
  const club = clubById(id, state);
  const clubBook = pastId ? club?.past.find((past) => past.id === pastId) : club?.current;
  const finished = clubBook?.status === 'done';
  const book = clubBook ? bookById(clubBook.bookId) : undefined;
  const myPage = book && state.userId ? pageOf(state.userId, book.id, state) : 0;
  const { inputRef, text, onChangeText, take, giveBack } = useComposer();
  const [page, setPage] = useState<string | null>(null);
  // Someone else's note the reader is reporting.
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const notePage = Math.max(0, Math.min(book?.pages ?? 0, Number(page ?? myPage) || 0));

  useFocusEffect(
    useCallback(() => {
      const shown = clubById(id);
      const target = pastId ? shown?.past.find((past) => past.id === pastId) : shown?.current;
      if (target) refreshNotes(target.id);
    }, [id, pastId]),
  );

  if (!club || !clubBook || !book) {
    return (
      <View style={[styles.root, styles.gone, { paddingTop: insets.top + spacing.lg }]}>
        <BackButton />
        <EmptyState title={t().club.noBook} />
      </View>
    );
  }

  const notes = notesFor(clubBook.id, state);

  const send = () => {
    const clean = take();
    if (!clean) return;
    tapFeedback();
    // Not saved (a suspended account, no connection): the words come back to the field.
    void addClubNote(clubBook.id, notePage, clean).then((saved) => {
      if (!saved) giveBack(clean);
    });
    setPage(null);
    setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        ref={list}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <BackButton />
        <PageHeader
          style={styles.header}
          eyebrow={finished ? t().club.readTogetherIn(club.name) : t().club.youAt(club.name, myPage)}
          title={book.title}
        />
        {finished ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })}
            hitSlop={6}
            style={styles.bookLink}
          >
            <Text variant="small" color="accent">
              {t().club.openBookPage}
            </Text>
          </Pressable>
        ) : null}

        {/* Only once the notes are in: "no notes yet" must not flash past. */}
        {notes.length === 0 && state.notes[clubBook.id] ? (
          <Text color="textSecondary">{finished ? t().club.noPastNotes : t().club.firstNote}</Text>
        ) : null}

        {notes.map((note) => {
          const mine = note.userId === state.userId;
          if (clubLineAhead(note, [clubBook], state.userId, library.entries)) {
            return (
              <View key={note.id} style={[styles.note, styles.sealed]} accessibilityLabel={t().club.sealedNote(note.page)}>
                <Avatar uri={note.friend.avatarUri} name={note.friend.name} size={32} />
                <View style={styles.noteBody}>
                  <View style={styles.noteHead}>
                    <Text variant="label">{note.friend.name}</Text>
                    <Text variant="hand" color="textSecondary">
                      {t().common.page(note.page)}
                    </Text>
                  </View>
                  <View style={styles.lockLine}>
                    <Icon name="lock" size={14} color="textMuted" />
                    <Text variant="small" color="textMuted">
                      {finished ? t().club.sealedPast : t().club.opensIn(note.page - myPage)}
                    </Text>
                  </View>
                </View>
              </View>
            );
          }
          const remove = async () => {
            if (await confirm(t().editors.deleteNoteTitle, note.text, t().common.delete)) deleteClubNote(clubBook.id, note.id);
          };
          return (
            <Pressable
              key={note.id}
              accessibilityHint={mine ? t().club.holdToDelete : undefined}
              onLongPress={mine ? remove : undefined}
              style={styles.note}
            >
              <Avatar uri={note.friend.avatarUri} name={note.friend.name} size={32} />
              <View style={styles.noteBody}>
                <View style={styles.noteHead}>
                  <Text variant="label">{mine ? t().common.you : note.friend.name}</Text>
                  <Text variant="hand" color="textSecondary">
                    {t().common.page(note.page)}
                  </Text>
                </View>
                <Text>{note.text}</Text>
                <View style={styles.noteFoot}>
                  <Text variant="caption" color="textMuted">
                    {note.when}
                  </Text>
                  {mine ? (
                    <Pressable accessibilityRole="button" onPress={remove} hitSlop={6}>
                      <Text variant="caption" color="textMuted">
                        {t().common.delete}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setReporting({ kind: 'club_note', id: note.id, person: note.friend })}
                      hitSlop={6}
                    >
                      <Text variant="caption" color="textMuted">
                        {t().safety.report}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      {finished ? (
        <View style={{ height: Math.max(insets.bottom, spacing.md) }} />
      ) : (
        <View style={[styles.composer, { paddingBottom: keyboard ? spacing.md : Math.max(insets.bottom, spacing.md) }]}>
          <View style={styles.pageField}>
            <Text variant="caption" color="textMuted">
              {t().club.pageShort}
            </Text>
            <TextInput
              value={page ?? String(myPage)}
              onChangeText={(value) => setPage(value.replace(/\D/g, '').slice(0, 5))}
              keyboardType="number-pad"
              accessibilityLabel={t().club.notePage}
              style={styles.pageInput}
            />
          </View>
          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={onChangeText}
            placeholder={t().club.notePlaceholder}
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            multiline
            maxLength={1000}
            onSubmitEditing={send}
            onKeyPress={(event) => sendOnEnter(event, send)}
            submitBehavior="submit"
            returnKeyType="send"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t().club.send}
            disabled={!text.trim()}
            onPress={send}
            style={[styles.send, !text.trim() && styles.sendOff]}
          >
            <Icon name="chevronRight" size={20} color="textOnAccent" strokeWidth={2.25} />
          </Pressable>
        </View>
      )}
      <SafetySheet target={reporting} onClose={() => setReporting(null)} />
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
  bookLink: {
    alignSelf: 'flex-start',
    marginTop: -spacing.md,
    marginBottom: spacing.sm,
  },
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  gone: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
  },
  content: {
    gap: spacing.lg,
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.xxl,
  },
  header: {
    marginTop: -spacing.md,
  },
  note: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sealed: {
    opacity: 0.75,
  },
  noteBody: {
    flex: 1,
    gap: 2,
  },
  noteHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  noteFoot: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: 2,
  },
  lockLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  pageField: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    paddingLeft: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  pageInput: {
    width: 48,
    height: 44,
    paddingHorizontal: spacing.xs,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: colors.text,
    outlineWidth: 0,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: spacing.lg,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    fontFamily: typography.body.fontFamily,
    fontSize: typography.body.fontSize,
    color: colors.text,
    outlineWidth: 0,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: {
    opacity: 0.35,
  },
}));
