import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  Avatar,
  BackButton,
  confirm,
  EmptyState,
  Icon,
  IconButton,
  ListGroup,
  ListRow,
  Sheet,
  Text,
  TopBar,
} from '@/components/ui';
import { bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { ClubEventLine } from '@/features/club/ClubEventLine';
import { clubLineAhead } from '@/features/club/clubSpoiler';
import {
  clubById,
  deleteClubMessage,
  listenToChat,
  markChatSeen,
  messagesFor,
  pageOf,
  refreshMessages,
  sendClubMessage,
  useClubs,
} from '@/features/club/clubStore';
import { isBlocked, useFeedState } from '@/features/feed/feedStore';
import { useLibrary } from '@/features/library/libraryStore';
import { confirmBlock, SafetySheet, type SafetyTarget } from '@/features/safety/SafetySheet';
import { sealedLine } from '@/features/spoiler/spoiler';
import { useComposer } from '@/lib/composer';
import { tapFeedback } from '@/lib/haptics';
import { sendOnEnter, useKeyboardVisible } from '@/lib/keyboard';
import { colors, radii, spacing, themed, typography } from '@/theme';
import { locale, t } from '@/i18n';

const clock = (iso: string) => new Date(iso).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
// Under each line, the page its writer was on and the time: the book is
// what everyone shares, so where in it a line was written is half its sense.
const stamp = (message: { page: number; createdAt: string }) =>
  message.page > 0 ? `${t().common.page(message.page)} · ${clock(message.createdAt)}` : clock(message.createdAt);

// A member's shelf and profile, from their face in the chat.
function openProfile(userId: string) {
  tapFeedback();
  router.push({ pathname: '/friend/[id]', params: { id: userId } });
}

function dayLabel(iso: string): string {
  const day = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (day.toDateString() === today.toDateString()) return t().timeline.today;
  if (day.toDateString() === yesterday.toDateString()) return t().timeline.yesterday;
  return day.toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
}

// Past this long a pause, the next message starts a new run with a face.
const RUN_GAP = 10 * 60 * 1000;
const SWIPE = 64;

// Dragging a message to the right, past a little way, answers it: it springs
// back and the composer opens on a quote of it.
function SwipeToReply({ onReply, children }: { onReply: () => void; children: ReactNode }) {
  const x = useSharedValue(0);
  const pan = Gesture.Pan()
    .activeOffsetX(16)
    .failOffsetY([-12, 12])
    .onUpdate((event) => {
      x.value = Math.max(0, Math.min(SWIPE + 16, event.translationX));
    })
    .onEnd(() => {
      if (x.value >= SWIPE) scheduleOnRN(onReply);
      x.value = withSpring(0, { damping: 18, stiffness: 220 });
    });
  const row = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const hint = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [16, SWIPE], [0, 1], 'clamp'),
    transform: [{ scale: interpolate(x.value, [16, SWIPE], [0.6, 1], 'clamp') }],
  }));
  return (
    <GestureDetector gesture={pan}>
      <View>
        <Animated.View style={[styles.swipeHint, hint]} pointerEvents="none">
          <Icon name="comment" size={18} color="textSecondary" />
        </Animated.View>
        <Animated.View style={row}>{children}</Animated.View>
      </View>
    </GestureDetector>
  );
}

// The message being answered, small at the top of the answer.
function Quote({ message, mine, hidden }: { message?: ClubChatMessage; mine: boolean; hidden: boolean }) {
  return (
    <View style={[styles.quote, mine ? styles.quoteMine : styles.quoteTheirs]}>
      <Text variant="label" color={mine ? 'textOnAccent' : 'accent'} numberOfLines={1}>
        {message ? message.friend.name : t().chat.message}
      </Text>
      <Text
        variant="small"
        color={mine ? 'textOnAccent' : 'textSecondary'}
        numberOfLines={2}
        style={mine && styles.quoteMineText}
      >
        {!message ? t().chat.deleted : hidden ? t().club.ahead(message.page) : message.text}
      </Text>
    </View>
  );
}

type ClubChatMessage = ReturnType<typeof messagesFor>[number];

// The club's group chat, laid out like a messenger. Each line still carries
// the page its writer was on: a line from someone further on in the book
// stays sealed until the reader taps it.
export default function ClubChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useClubs();
  const library = useLibrary();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();
  const list = useRef<ScrollView>(null);
  const { inputRef, text, onChangeText, take, giveBack } = useComposer();
  const [shown, setShown] = useState<Set<string>>(new Set());
  const club = clubById(id, state);
  const clubBook = club?.current;
  const book = clubBook ? bookById(clubBook.bookId) : undefined;
  const myPage = book && state.userId ? pageOf(state.userId, book.id, state) : 0;
  // Messages from people the reader blocked stay out of the chat.
  const social = useFeedState();
  const messages = messagesFor(id, state).filter((message) => !isBlocked(message.userId, social));
  const [reportNext, setReportNext] = useState<SafetyTarget | null>(null);
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  const byId = new Map(messages.map((message) => [message.id, message]));
  const lastId = messages.at(-1)?.id;
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const replying = replyTo ? byId.get(replyTo) : undefined;
  const menuMessage = menuFor ? byId.get(menuFor) : undefined;
  // From someone further on in the book, and not opened yet.
  // A line about a book the club has finished stays sealed too, for whoever
  // has not got that far in it.
  const isAhead = (message: (typeof messages)[number]) =>
    !shown.has(message.id) && !!club && clubLineAhead(message, [club.current, ...club.past], state.userId, library.entries);
  const startReply = (messageId: string) => {
    setReplyTo(messageId);
    inputRef.current?.focus();
  };

  useFocusEffect(
    useCallback(() => {
      refreshMessages(id);
      return listenToChat(id);
    }, [id]),
  );

  // Whatever arrives while the chat is open counts as read.
  useEffect(() => {
    markChatSeen(id);
    setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50);
  }, [id, lastId]);

  if (!club) {
    return (
      <View style={[styles.root, styles.gone, { paddingTop: insets.top + spacing.lg }]}>
        <BackButton />
        <EmptyState title={t().club.cantSee} />
      </View>
    );
  }

  const send = () => {
    const clean = take();
    if (!clean) return;
    tapFeedback();
    const answering = replyTo;
    setReplyTo(null);
    // Not sent (a suspended account, no connection): the words come back to the field.
    void sendClubMessage(club, clean, answering ?? undefined).then((sent) => {
      if (sent) return;
      giveBack(clean);
      if (answering) setReplyTo((now) => now ?? answering);
    });
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <TopBar
        style={[styles.top, { paddingTop: insets.top + spacing.sm }]}
        title={club.name}
        subtitle={book ? t().club.youAt(book.title, myPage) : t().clubs.readers(club.members.length)}
        right={
          book ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t().chat.openBook(book.title)}
              onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id, closed: '1' } })}
              hitSlop={spacing.sm}
              style={({ pressed }) => pressed && styles.coverPressed}
            >
              <BookCover book={book} width={28} />
            </Pressable>
          ) : undefined
        }
      />

      <ScrollView
        ref={list}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
      >
        {messages.length === 0 ? (
          <View style={styles.empty}>
            <Icon name="comment" size={28} color="textMuted" />
            <Text color="textSecondary" align="center">
              {t().chat.empty}
            </Text>
          </View>
        ) : null}

        {messages.map((message, index) => {
          const before = messages[index - 1];
          const mine = message.userId === state.userId;
          const newDay = !before || dayLabel(before.createdAt) !== dayLabel(message.createdAt);
          // A run is one person writing without a long pause, as in WhatsApp:
          // a new run brings the name and the face back.
          const firstOfRun =
            newDay ||
            !!before?.kind ||
            before?.userId !== message.userId ||
            Date.parse(message.createdAt) - Date.parse(before.createdAt) > RUN_GAP;
          if (message.kind) {
            return (
              <View key={message.id}>
                {newDay ? (
                  <View style={styles.day}>
                    <Text variant="caption" color="textSecondary">
                      {dayLabel(message.createdAt)}
                    </Text>
                  </View>
                ) : null}
                <ClubEventLine kind={message.kind} friend={message.friend} mine={mine} time={clock(message.createdAt)} />
              </View>
            );
          }
          const sealed = isAhead(message);
          const quoted = message.replyTo ? byId.get(message.replyTo) : undefined;

          return (
            <View key={message.id}>
              {newDay ? (
                <View style={styles.day}>
                  <Text variant="caption" color="textSecondary">
                    {dayLabel(message.createdAt)}
                  </Text>
                </View>
              ) : null}
              <SwipeToReply onReply={() => startReply(message.id)}>
                <View style={[styles.line, mine && styles.lineMine, firstOfRun && styles.runStart]}>
                  {!mine ? (
                    <View style={styles.avatarSlot}>
                      {firstOfRun ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t().chat.openProfile(message.friend.name)}
                          hitSlop={6}
                          onPress={() => openProfile(message.userId)}
                        >
                          <Avatar uri={message.friend.avatarUri} name={message.friend.name} size={30} />
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                  {sealed ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t().chat.sealedLabel(message.page)}
                      onPress={() => setShown(new Set(shown).add(message.id))}
                      onLongPress={() => setMenuFor(message.id)}
                      style={[styles.bubble, styles.sealed, firstOfRun && styles.tailTheirs]}
                    >
                      {firstOfRun ? (
                        <Text variant="label" color="accent">
                          {message.friend.name}
                        </Text>
                      ) : null}
                      <View style={styles.sealedLine}>
                        <Icon name="lock" size={14} color="textMuted" />
                        <Text variant="small" color="textSecondary">
                          {sealedLine(message.page)}
                        </Text>
                      </View>
                      <Text variant="caption" color="accent">
                        {t().chat.tapToShow}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      onLongPress={() => {
                        tapFeedback();
                        setMenuFor(message.id);
                      }}
                      accessibilityHint={t().chat.replyHint}
                      style={[
                        styles.bubble,
                        mine ? styles.bubbleMine : styles.bubbleTheirs,
                        firstOfRun && (mine ? styles.tailMine : styles.tailTheirs),
                      ]}
                    >
                      {!mine && firstOfRun ? (
                        <Text variant="label" color="accent" style={styles.name}>
                          {message.friend.name}
                        </Text>
                      ) : null}
                      {message.replyTo ? (
                        <Quote message={quoted} mine={mine} hidden={!!quoted && isAhead(quoted)} />
                      ) : null}
                      <Text color={mine ? 'textOnAccent' : 'text'}>
                        {message.text}
                        {/* Room at the end of the last line for the time: an
                            unseen copy of it. Spaces would not do; a line
                            lets them hang past its edge, and a last line
                            that fills the bubble ran under the time. */}
                        <Text
                          variant="caption"
                          style={styles.timeRoom}
                          accessibilityElementsHidden
                          importantForAccessibility="no"
                        >
                          {' \u00a0\u00a0' + stamp(message)}
                        </Text>
                      </Text>
                      <Text variant="caption" style={[styles.time, mine ? styles.timeMine : styles.timeTheirs]}>
                        {stamp(message)}
                      </Text>
                    </Pressable>
                  )}
                </View>
              </SwipeToReply>
            </View>
          );
        })}
      </ScrollView>

      <View style={[styles.composer, { paddingBottom: keyboard ? spacing.md : Math.max(insets.bottom, spacing.md) }]}>
        {replying ? (
          <View style={styles.replyBar}>
            <View style={styles.replyMark} />
            <View style={styles.replyText}>
              <Text variant="label" color="accent">
                {replying.userId === state.userId ? t().chat.replyToSelf : t().chat.replyTo(replying.friend.name)}
              </Text>
              <Text variant="small" color="textSecondary" numberOfLines={1}>
                {isAhead(replying) ? t().club.ahead(replying.page) : replying.text}
              </Text>
            </View>
            <IconButton plain icon="close" label={t().chat.cancelReply} onPress={() => setReplyTo(null)} />
          </View>
        ) : null}
        {/* A note pinned to the page belongs on the page, not in the talk. */}
        {book && !replying && !keyboard ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/club/[id]/notes', params: { id: club.id } })}
            style={({ pressed }) => [styles.chip, pressed && styles.coverPressed]}
          >
            <Icon name="pin" size={14} color="textSecondary" />
            <Text variant="caption" color="textSecondary">
              {t().chat.noteHere}
            </Text>
          </Pressable>
        ) : null}
        <View style={styles.composerRow}>
          <TextInput
            ref={inputRef}
            value={text}
            onChangeText={onChangeText}
            placeholder={book ? t().chat.placeholderAt(myPage) : t().chat.placeholder}
            placeholderTextColor={colors.placeholder}
            style={styles.input}
            multiline
            maxLength={1000}
            onSubmitEditing={send}
            onKeyPress={(event) => sendOnEnter(event, send)}
            submitBehavior="submit"
            returnKeyType="send"
            accessibilityLabel={t().chat.message}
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
      </View>

      <Sheet
        visible={!!menuMessage}
        onClose={() => setMenuFor(null)}
        onHidden={() => {
          if (reportNext) setReporting(reportNext);
          setReportNext(null);
        }}
      >
        {menuMessage ? (
          <ListGroup>
            <ListRow
              leading="comment"
              title={t().chat.reply}
              chevron={false}
              onPress={() => {
                setMenuFor(null);
                startReply(menuMessage.id);
              }}
            />
            {menuMessage.userId === state.userId ? (
              <ListRow
                leading="close"
                title={t().chat.deleteMessage}
                danger
                onPress={async () => {
                  setMenuFor(null);
                  if (await confirm(t().chat.deleteTitle, menuMessage.text, t().common.delete))
                    deleteClubMessage(club.id, menuMessage.id);
                }}
              />
            ) : (
              <>
                <ListRow
                  leading="flag"
                  title={t().chat.report}
                  chevron={false}
                  onPress={() => {
                    setReportNext({ kind: 'club_message', id: menuMessage.id, person: menuMessage.friend });
                    setMenuFor(null);
                  }}
                />
                <ListRow
                  leading="block"
                  title={t().chat.block(menuMessage.friend.name)}
                  danger
                  chevron={false}
                  onPress={() => {
                    const person = menuMessage.friend;
                    setMenuFor(null);
                    void confirmBlock(person);
                  }}
                />
              </>
            )}
          </ListGroup>
        ) : null}
      </Sheet>
      <SafetySheet target={reporting} onClose={() => setReporting(null)} />
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
  coverPressed: {
    opacity: 0.6,
  },
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  gone: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
  },
  top: {
    paddingHorizontal: spacing.screen,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  content: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.lg,
  },
  // The day, as a small pill in the middle of the chat.
  day: {
    alignSelf: 'center',
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: 3,
  },
  lineMine: {
    justifyContent: 'flex-end',
  },
  runStart: {
    marginTop: spacing.md,
  },
  avatarSlot: {
    width: 30,
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: spacing.md,
    paddingTop: 7,
    paddingBottom: 7,
    borderRadius: 18,
  },
  bubbleMine: {
    backgroundColor: colors.accent,
  },
  bubbleTheirs: {
    backgroundColor: colors.surface,
  },
  // The first bubble of a run points at its writer, top corner squared.
  tailMine: {
    borderTopRightRadius: 5,
  },
  tailTheirs: {
    borderTopLeftRadius: 5,
  },
  name: {
    marginBottom: 1,
  },
  time: {
    position: 'absolute',
    right: spacing.md - 2,
    bottom: 5,
    fontSize: 11,
  },
  timeRoom: {
    fontSize: 11,
    color: 'transparent',
  },
  timeMine: {
    color: colors.textOnAccent,
    opacity: 0.7,
  },
  timeTheirs: {
    color: colors.textMuted,
  },
  sealed: {
    gap: 2,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  sealedLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  quote: {
    marginTop: 2,
    marginBottom: spacing.xs,
    paddingVertical: 5,
    paddingHorizontal: spacing.sm,
    borderLeftWidth: 3,
    borderRadius: 8,
  },
  quoteMine: {
    borderLeftColor: colors.textOnAccent,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  quoteMineText: {
    opacity: 0.85,
  },
  quoteTheirs: {
    borderLeftColor: colors.accent,
    backgroundColor: colors.background,
  },
  swipeHint: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  replyBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingLeft: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  replyMark: {
    width: 3,
    alignSelf: 'stretch',
    marginVertical: spacing.sm,
    borderRadius: 2,
    backgroundColor: colors.accent,
  },
  replyText: {
    flex: 1,
    paddingVertical: spacing.sm,
  },
  composer: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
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
