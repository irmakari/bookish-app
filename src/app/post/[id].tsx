import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, BackButton, confirm, EmptyState, Icon, ListGroup, ListRow, SectionHeader, Sheet, showToast, Text } from '@/components/ui';
import type { Comment } from '@/data/feed';
import { FeedCard } from '@/features/feed/FeedCard';
import { addComment, deleteComment, editComment, findPost, isMe, isMine, useFeedState } from '@/features/feed/feedStore';
import { confirmBlock, SafetySheet, type SafetyTarget } from '@/features/safety/SafetySheet';
import { useComposer } from '@/lib/composer';
import { tapFeedback } from '@/lib/haptics';
import { useKeyboardVisible } from '@/lib/keyboard';
import { colors, radii, spacing, themed, typography } from '@/theme';
import { t } from '@/i18n';

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useFeedState();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const { inputRef, text, onChangeText, take, fill } = useComposer();
  const list = useRef<ScrollView>(null);
  // A comment held down: the reader's own to edit or delete; someone else's
  // to report, block its writer or, under the reader's own post, remove. The
  // report sheet, or the field for editing, comes once this menu has gone.
  const [menuFor, setMenuFor] = useState<Comment | null>(null);
  const [reportNext, setReportNext] = useState<SafetyTarget | null>(null);
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const [editNext, setEditNext] = useState<Comment | null>(null);
  // The reader's comment being changed in the field below.
  const [editing, setEditing] = useState<Comment | null>(null);
  const post = findPost(state, id);
  const comments = state.comments[id] ?? [];

  if (!post) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + spacing.lg }]}>
        <View style={styles.gone}>
          <BackButton />
          <EmptyState
            title={t().comments.gone}
            body={t().comments.goneBody}
            action={{ label: t().comments.backToFeed, onPress: () => router.navigate('/feed') }}
          />
        </View>
      </View>
    );
  }

  const postMine = isMine(post);

  const startEdit = (comment: Comment) => {
    setEditing(comment);
    fill(comment.text);
    setTimeout(() => inputRef.current?.focus(), 50);
  };
  const stopEdit = () => {
    setEditing(null);
    fill('');
    inputRef.current?.blur();
  };
  const askDelete = async (comment: Comment) => {
    if (await confirm(t().comments.deleteTitle, comment.text, t().common.delete)) deleteComment(post.id, comment.id);
  };
  const askRemove = async (comment: Comment) => {
    if (await confirm(t().comments.removeTitle, t().comments.removeBody(comment.friend.name), t().common.remove)) {
      deleteComment(post.id, comment.id);
      showToast(t().comments.removed);
    }
  };

  const send = () => {
    const clean = take();
    if (!clean) return;
    tapFeedback();
    if (editing) {
      if (clean !== editing.text) editComment(post.id, editing.id, clean);
      setEditing(null);
      inputRef.current?.blur();
      return;
    }
    addComment(post.id, clean);
    // Show the comment just sent, at the end of the list.
    setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={0}
    >
      <ScrollView
        ref={list}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.lg }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        <BackButton />
        <FeedCard item={post} detail />
        <SectionHeader title={comments.length ? t().comments.count(comments.length) : t().comments.none} />
        {comments.length === 0 ? (
          <Text color="textSecondary">{t().comments.first}</Text>
        ) : (
          comments.map((comment) => {
            const mine = isMe(comment.friend.id);
            return (
              <Pressable
                key={comment.id}
                accessibilityRole="button"
                accessibilityHint={mine ? t().comments.holdForOptions : t().comments.holdToReport}
                onLongPress={() => setMenuFor(comment)}
                style={styles.comment}
              >
                <Avatar uri={comment.friend.avatarUri} name={comment.friend.name} size={32} />
                <View style={styles.commentBody}>
                  <View style={styles.commentHead}>
                    <Text variant="label">{mine ? t().common.you : comment.friend.name}</Text>
                    <Text variant="caption" color="textMuted">
                      {comment.when}
                      {comment.edited ? ` · ${t().comments.edited}` : ''}
                    </Text>
                  </View>
                  <Text>{comment.text}</Text>
                  {mine ? (
                    <View style={styles.commentActions}>
                      <Pressable accessibilityRole="button" onPress={() => startEdit(comment)} hitSlop={6}>
                        <Text variant="caption" color={editing?.id === comment.id ? 'accent' : 'textMuted'}>
                          {t().comments.edit}
                        </Text>
                      </Pressable>
                      <Pressable accessibilityRole="button" onPress={() => void askDelete(comment)} hitSlop={6}>
                        <Text variant="caption" color="textMuted">
                          {t().common.delete}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      <Sheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        onHidden={() => {
          if (reportNext) setReporting(reportNext);
          if (editNext) startEdit(editNext);
          setReportNext(null);
          setEditNext(null);
        }}
        title={
          menuFor ? (isMe(menuFor.friend.id) ? t().comments.mineTitle : t().comments.menuTitle(menuFor.friend.name)) : undefined
        }
      >
        {menuFor && isMe(menuFor.friend.id) ? (
          <ListGroup>
            <ListRow
              leading="edit"
              title={t().comments.edit}
              chevron={false}
              onPress={() => {
                setEditNext(menuFor);
                setMenuFor(null);
              }}
            />
            <ListRow
              leading="close"
              title={t().common.delete}
              danger
              chevron={false}
              onPress={() => {
                const comment = menuFor;
                setMenuFor(null);
                void askDelete(comment);
              }}
            />
          </ListGroup>
        ) : menuFor ? (
          <ListGroup>
            {postMine ? (
              <ListRow
                leading="close"
                title={t().comments.remove}
                danger
                chevron={false}
                onPress={() => {
                  const comment = menuFor;
                  setMenuFor(null);
                  void askRemove(comment);
                }}
              />
            ) : null}
            <ListRow
              leading="flag"
              title={t().comments.report}
              chevron={false}
              onPress={() => {
                setReportNext({ kind: 'comment', id: menuFor.id, person: menuFor.friend });
                setMenuFor(null);
              }}
            />
            <ListRow
              leading="block"
              title={t().chat.block(menuFor.friend.name)}
              danger
              chevron={false}
              onPress={() => {
                const person = menuFor.friend;
                setMenuFor(null);
                void confirmBlock(person);
              }}
            />
          </ListGroup>
        ) : null}
      </Sheet>
      <SafetySheet target={reporting} onClose={() => setReporting(null)} />

      {editing ? (
        <View style={styles.editBar}>
          <Icon name="edit" size={16} color="textSecondary" />
          <Text variant="small" color="textSecondary" style={styles.editLabel}>
            {t().comments.editing}
          </Text>
          <Pressable accessibilityRole="button" onPress={stopEdit} hitSlop={spacing.sm}>
            <Text variant="label" color="accent">
              {t().comments.cancelEdit}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {/* On the keyboard the home indicator's room is not needed. */}
      <View style={[styles.composer, editing && styles.composerJoined, { paddingBottom: keyboard ? spacing.md : Math.max(insets.bottom, spacing.md) }]}>
        <TextInput
          ref={inputRef}
          value={text}
          onChangeText={onChangeText}
          placeholder={t().comments.placeholder}
          placeholderTextColor={colors.placeholder}
          style={styles.input}
          multiline
          maxLength={500}
          onSubmitEditing={send}
          // Return sends, and the keyboard stays for the next comment.
          submitBehavior="submit"
          returnKeyType="send"
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={editing ? t().comments.save : t().club.send}
          disabled={!text.trim()}
          onPress={send}
          style={[styles.send, !text.trim() && styles.sendOff]}
        >
          <Icon name={editing ? 'check' : 'chevronRight'} size={20} color="textOnAccent" strokeWidth={2.25} />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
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
  comment: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  commentBody: {
    flex: 1,
    gap: 2,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  commentActions: {
    flexDirection: 'row',
    gap: spacing.lg,
  },
  editBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  editLabel: {
    flex: 1,
  },
  // Under the editing bar, which draws the line above both.
  composerJoined: {
    borderTopWidth: 0,
  },
  commentHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
    paddingBottom: 10,
    borderRadius: 22,
    backgroundColor: colors.surface,
    ...typography.body,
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
