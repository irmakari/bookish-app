import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, BackButton, Button, confirm, Icon, Text } from '@/components/ui';
import { FeedCard } from '@/features/feed/FeedCard';
import { addComment, allPosts, deleteComment, isMe, useFeedState } from '@/features/feed/feedStore';
import { tapFeedback } from '@/lib/haptics';
import { useKeyboardVisible } from '@/lib/keyboard';
import { colors, fonts, radii, sizes, spacing, themed } from '@/theme';

export default function PostScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useFeedState();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const [text, setText] = useState('');
  const list = useRef<ScrollView>(null);
  const post = allPosts(state).find((item) => item.id === id);
  const comments = state.comments[id] ?? [];

  if (!post) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + spacing.lg }]}>
        <View style={styles.gone}>
          <BackButton />
          <Text variant="heading">Bu gönderi artık yok</Text>
          <Text color="textSecondary">Silinmiş ya da gizlenmiş olabilir.</Text>
          <Button label="Akışa dön" onPress={() => router.navigate('/feed')} />
        </View>
      </View>
    );
  }

  const send = () => {
    const clean = text.trim();
    if (!clean) return;
    tapFeedback();
    addComment(post.id, clean);
    setText('');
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
        <Text variant="subheading">
          {comments.length ? `${comments.length} yorum` : 'Henüz yorum yok'}
        </Text>
        {comments.length === 0 ? (
          <Text color="textSecondary">İlk yorumu sen yaz.</Text>
        ) : (
          comments.map((comment) => {
            const mine = isMe(comment.friend.id);
            return (
              <Pressable
                key={comment.id}
                accessibilityRole={mine ? 'button' : undefined}
                accessibilityHint={mine ? 'Basılı tutarak sil' : undefined}
                onLongPress={
                  mine
                    ? async () => {
                        if (await confirm('Yorum silinsin mi?', comment.text, 'Sil')) deleteComment(post.id, comment.id);
                      }
                    : undefined
                }
                style={styles.comment}
              >
                <Avatar uri={comment.friend.avatarUri} name={comment.friend.name} size={32} />
                <View style={styles.commentBody}>
                  <View style={styles.commentHead}>
                    <Text variant="label">{mine ? 'Sen' : comment.friend.name}</Text>
                    <Text variant="caption" color="textMuted">
                      {comment.when}
                    </Text>
                  </View>
                  <Text>{comment.text}</Text>
                  {mine ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={async () => {
                        if (await confirm('Yorum silinsin mi?', comment.text, 'Sil')) deleteComment(post.id, comment.id);
                      }}
                      hitSlop={6}
                    >
                      <Text variant="caption" color="textMuted">
                        Sil
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>

      {/* On the keyboard the home indicator's room is not needed. */}
      <View style={[styles.composer, { paddingBottom: keyboard ? spacing.md : Math.max(insets.bottom, spacing.md) }]}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Yorum yaz…"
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
          accessibilityLabel="Gönder"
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
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: 22,
    backgroundColor: colors.surface,
    fontFamily: fonts.sans,
    fontSize: 16,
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
  sizesTouch: {
    minHeight: sizes.touch,
  },
}));
