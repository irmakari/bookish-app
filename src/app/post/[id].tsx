import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, BackButton, confirm, EmptyState, Icon, ListGroup, ListRow, SectionHeader, Sheet, Text } from '@/components/ui';
import type { Comment } from '@/data/feed';
import { FeedCard } from '@/features/feed/FeedCard';
import { addComment, allPosts, deleteComment, isMe, useFeedState } from '@/features/feed/feedStore';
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
  const { inputRef, text, onChangeText, take } = useComposer();
  const list = useRef<ScrollView>(null);
  // Someone else's comment held down: report it or block its writer. The
  // report sheet opens once this menu has gone.
  const [menuFor, setMenuFor] = useState<Comment | null>(null);
  const [reportNext, setReportNext] = useState<SafetyTarget | null>(null);
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const post = allPosts(state).find((item) => item.id === id);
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

  const send = () => {
    const clean = take();
    if (!clean) return;
    tapFeedback();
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
                accessibilityHint={mine ? t().club.holdToDelete : t().comments.holdToReport}
                onLongPress={
                  mine
                    ? async () => {
                        if (await confirm(t().comments.deleteTitle, comment.text, t().common.delete)) deleteComment(post.id, comment.id);
                      }
                    : () => setMenuFor(comment)
                }
                style={styles.comment}
              >
                <Avatar uri={comment.friend.avatarUri} name={comment.friend.name} size={32} />
                <View style={styles.commentBody}>
                  <View style={styles.commentHead}>
                    <Text variant="label">{mine ? t().common.you : comment.friend.name}</Text>
                    <Text variant="caption" color="textMuted">
                      {comment.when}
                    </Text>
                  </View>
                  <Text>{comment.text}</Text>
                  {mine ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={async () => {
                        if (await confirm(t().comments.deleteTitle, comment.text, t().common.delete)) deleteComment(post.id, comment.id);
                      }}
                      hitSlop={6}
                    >
                      <Text variant="caption" color="textMuted">
                        {t().common.delete}
                      </Text>
                    </Pressable>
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
          setReportNext(null);
        }}
        title={menuFor ? t().comments.menuTitle(menuFor.friend.name) : undefined}
      >
        {menuFor ? (
          <ListGroup>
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

      {/* On the keyboard the home indicator's room is not needed. */}
      <View style={[styles.composer, { paddingBottom: keyboard ? spacing.md : Math.max(insets.bottom, spacing.md) }]}>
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
          accessibilityLabel={t().club.send}
          disabled={!text.trim()}
          onPress={send}
          style={[styles.send, !text.trim() && styles.sendOff]}
        >
          <Icon name="chevronRight" size={20} color="textOnAccent" strokeWidth={2.25} />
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
