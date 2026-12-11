import * as Linking from 'expo-linking';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Platform, Pressable, Share, View } from 'react-native';

import {
  Avatar,
  BackButton,
  Button,
  confirm,
  EmptyState,
  Icon,
  IconButton,
  ListGroup,
  ListRow,
  Screen,
  Section,
  Sheet,
  showToast,
  Text,
} from '@/components/ui';
import { bookById } from '@/data/books';
import { useSavedAvatar } from '@/features/avatar/avatar';
import { BookCover } from '@/features/book/BookCover';
import { ROOM_BANNER } from '@/features/club/cafeScene';
import { daysLeftLabel } from '@/features/club/clubDates';
import { ClubEventLine } from '@/features/club/ClubEventLine';
import { clubLineAhead } from '@/features/club/clubSpoiler';
import {
  type Club,
  clubById,
  clubPerson,
  deleteClub,
  isClubOwner,
  leaveClub,
  messagesFor,
  notesFor,
  pageOf,
  refreshClubs,
  refreshNotes,
  setClubPublic,
  setClubSeats,
  unreadIn,
  useClubs,
} from '@/features/club/clubStore';
import { MemberProgress } from '@/features/club/MemberProgress';
import { SeatPicker } from '@/features/club/SeatPicker';
import { AccessPicker } from '@/features/club/AccessPicker';
import { useMySitting, useRoom } from '@/features/club/roomStore';
import { setStatus, useLibrary } from '@/features/library/libraryStore';
import { SafetySheet, type SafetyTarget } from '@/features/safety/SafetySheet';
import { suspendedOr } from '@/features/safety/suspension';
import { goBack } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';
import { locale, t } from '@/i18n';

async function invite(club: Club) {
  const link = Linking.createURL('/club/join', { queryParams: { code: club.inviteCode } });
  const message = t().club.inviteMessage(club.name, link, club.inviteCode);
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share) {
      await navigator.clipboard.writeText(message);
      showToast(t().club.inviteCopied);
      return;
    }
    await Share.share({ message });
  } catch {
    showToast(t().club.inviteCodeIs(club.inviteCode));
  }
}

export default function ClubScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const state = useClubs();
  const savedAvatar = useSavedAvatar();
  const inRoom = useRoom(id);
  const mySitting = useMySitting();
  const library = useLibrary();
  const club = clubById(id, state);
  const [inviting, setInviting] = useState(false);
  // A member reporting the club's name or about.
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);

  // Read again each time the screen comes into view.
  useFocusEffect(
    useCallback(() => {
      refreshClubs().then(() => {
        const current = clubById(id)?.current;
        if (current) refreshNotes(current.id);
      });
    }, [id]),
  );

  if (!club) {
    return (
      <Screen contentStyle={styles.content}>
        <BackButton />
        <EmptyState
          title={state.loaded ? t().club.cantSee : t().club.loading}
          body={state.loaded ? t().club.cantSeeBody : undefined}
        />
      </Screen>
    );
  }

  const owner = isClubOwner(club);
  const clubBook = club.current;
  const book = clubBook ? bookById(clubBook.bookId) : undefined;
  const myPage = book && state.userId ? pageOf(state.userId, book.id, state) : 0;
  const notes = clubBook ? notesFor(clubBook.id, state) : [];
  const open = notes.filter((note) => note.page <= myPage || note.userId === state.userId);
  const sealed = notes.length - open.length;
  const left = daysLeftLabel(clubBook?.endsOn);
  // The club moved on to a book that is not on the reader's shelf yet.
  const myStatus = book ? library.entries[book.id]?.status : undefined;
  const needsShelving = !!book && myStatus !== 'reading' && myStatus !== 'read';
  const chat = messagesFor(club.id, state).slice(-3);
  const unread = unreadIn(club.id, state);

  const openChat = () => router.push({ pathname: '/club/[id]/chat', params: { id: club.id } });

  const enterRoom = () =>
    // The first time, the reader makes their avatar on the way in.
    savedAvatar
      ? router.push({ pathname: '/club/[id]/room', params: { id: club.id } })
      : router.push({ pathname: '/avatar', params: { first: '1', club: club.id } });

  const endDate = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });

  const faces = (
    <View style={styles.memberRow}>
      <View style={styles.faces}>
        {club.members.slice(0, 5).map((member, index) => {
          const person = clubPerson(member.userId, state);
          return (
            <View key={member.userId} style={[styles.face, index > 0 && styles.faceOverlap]}>
              <Avatar uri={person.avatarUri} name={person.name} size={24} />
            </View>
          );
        })}
      </View>
      <Text variant="small" color="textSecondary">
        {t().clubs.readersOf(club.members.length, club.maxMembers)}
      </Text>
    </View>
  );

  // The club and its readers, then the café, then the talk, then the book
  // and where everyone is in it.
  return (
    <Screen scroll contentStyle={styles.content} onRefresh={refreshClubs}>
      <View style={styles.top}>
        <BackButton />
        <IconButton plain icon="share" label={t().club.invite} onPress={() => setInviting(true)} />
      </View>

      {/* The club at a glance: its book on the left, and on the right its
          name, the book, when it ends and who reads it. */}
      <View style={styles.headBlock}>
        <View style={styles.hero}>
          {book ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={book.title}
              accessibilityHint={t().search.opensPage}
              onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id, closed: '1' } })}
              style={({ pressed }) => pressed && styles.pressed}
            >
              <BookCover book={book} width={96} />
            </Pressable>
          ) : null}
          <View style={styles.heroText}>
            <Text variant="eyebrow" color="textSecondary">
              {club.isPublic ? t().club.openEyebrow : t().club.eyebrow}
            </Text>
            <Text variant="heading" style={styles.clubName} numberOfLines={2}>
              {club.name}
            </Text>
            <Text variant="small" color="textSecondary" numberOfLines={2}>
              {book ? `${book.title} · ${book.author}` : `${t().club.noBook}.`}
            </Text>
            <View style={styles.facts}>
              {clubBook?.endsOn ? (
                <View style={styles.fact}>
                  <Icon name="calendar" size={15} color="textSecondary" />
                  <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.factText}>
                    {[endDate(clubBook.endsOn), left].filter(Boolean).join(' · ')}
                  </Text>
                </View>
              ) : null}
              {faces}
            </View>
          </View>
        </View>
        {club.about ? <Text color="textSecondary">{club.about}</Text> : null}
      </View>

      {/* The club's reading room as a window onto the café. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t().club.room}
        onPress={enterRoom}
        style={({ pressed }) => [styles.room, pressed && styles.pressed]}
      >
        <Image source={ROOM_BANNER} style={styles.roomPicture} resizeMode="cover" />
        <View style={styles.roomShade}>
          <View style={styles.roomText}>
            <Text variant="label" style={styles.roomInk}>
              {t().club.room}
            </Text>
            <Text variant="small" style={[styles.roomInk, styles.roomDim]} numberOfLines={1}>
              {mySitting?.clubId === club.id
                ? t().club.youreIn
                : inRoom.length
                  ? t().club.readingNow(inRoom.length)
                  : t().club.roomEmpty}
            </Text>
          </View>
          <View style={styles.roomGo}>
            <Icon name="chevronRight" size={16} tint={ROOM_DARK} strokeWidth={2} />
          </View>
        </View>
      </Pressable>

      {/* Until someone else joins, inviting is the next step. */}
      {club.members.length === 1 ? (
        <ListGroup>
          <ListRow
            leading="addFriend"
            title={t().club.invite}
            subtitle={t().club.inviteDetail}
            onPress={() => setInviting(true)}
          />
        </ListGroup>
      ) : null}

      <Sheet
        visible={inviting}
        onClose={() => setInviting(false)}
        title={t().club.invite}
        subtitle={t().club.inviteBody}
      >
        <View style={styles.ticket}>
          <Text variant="eyebrow" color="textSecondary">
            {t().club.code}
          </Text>
          <Text variant="display" selectable style={styles.code}>
            {club.inviteCode}
          </Text>
          <Text variant="caption" color="textMuted">
            {t().club.holdToCopy}
          </Text>
        </View>
        {club.members.length >= club.maxMembers ? (
          <Text variant="small" color="textSecondary">
            {owner ? t().club.fullRaise : t().club.full}
          </Text>
        ) : null}
        <Button label={t().club.shareLink} onPress={() => invite(club)} />
        {/* The owner decides how many readers the club takes. */}
        {owner ? (
          <View style={styles.seats}>
            <Text variant="label" color="textSecondary">
              {t().club.seats}
            </Text>
            <SeatPicker
              value={club.maxMembers}
              least={club.members.length}
              onChange={(seats) => setClubSeats(club.id, seats).catch((error: Error) => showToast(clubRefusal(error)))}
            />
            <Text variant="label" color="textSecondary" style={styles.whoJoins}>
              {t().club.whoJoins}
            </Text>
            <AccessPicker
              open={club.isPublic}
              onChange={(open) => setClubPublic(club.id, open).catch((error: Error) => showToast(clubRefusal(error)))}
            />
          </View>
        ) : null}
      </Sheet>

      <View style={styles.rule} />

      {/* The talk, as it looks in the chat, with a way in at the bottom. */}
      <Section
        title={t().club.chat}
        trailing={
          unread ? (
            <Pressable accessibilityRole="button" onPress={openChat} hitSlop={spacing.sm} style={styles.unread}>
              <Text variant="label" color="accent">
                {t().club.newMessages(unread)}
              </Text>
            </Pressable>
          ) : undefined
        }
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t().club.chatLabel(unread)}
          onPress={openChat}
          style={({ pressed }) => [styles.chat, pressed && styles.pressed]}
        >
          {chat.length === 0 ? (
            <Text variant="small" color="textSecondary">
              {t().club.chatEmpty}
            </Text>
          ) : (
            chat.map((message) => {
              const mine = message.userId === state.userId;
              if (message.kind) {
                return <ClubEventLine key={message.id} kind={message.kind} friend={message.friend} mine={mine} />;
              }
              const ahead = clubLineAhead(message, [club.current, ...club.past], state.userId, library.entries);
              return (
                <View key={message.id} style={[styles.chatLine, mine && styles.chatLineMine]}>
                  {!mine ? <Avatar uri={message.friend.avatarUri} name={message.friend.name} size={26} /> : null}
                  <View
                    style={[
                      styles.bubble,
                      mine ? styles.bubbleMine : styles.bubbleTheirs,
                      ahead && styles.bubbleSealed,
                    ]}
                  >
                    {!mine ? (
                      <Text variant="caption" color="accent" numberOfLines={1}>
                        {message.friend.name}
                      </Text>
                    ) : null}
                    {ahead ? (
                      <View style={styles.sealedLine}>
                        <Icon name="lock" size={13} color="textMuted" />
                        <Text variant="small" color="textSecondary">
                          {t().club.ahead(message.page)}
                        </Text>
                      </View>
                    ) : (
                      <Text variant="small" color={mine ? 'textOnAccent' : 'text'} numberOfLines={3}>
                        {message.text}
                      </Text>
                    )}
                  </View>
                </View>
              );
            })
          )}
          <View style={styles.write}>
            <Text color="placeholder" style={styles.writeText} numberOfLines={1}>
              {t().club.writeSomething}
            </Text>
            <View style={styles.writeGo}>
              <Icon name="chevronRight" size={16} color="textOnAccent" strokeWidth={2.25} />
            </View>
          </View>
        </Pressable>
      </Section>

      {clubBook && book ? (
        <>
          <View style={styles.rule} />
          <Section title={t().club.whereWeAre}>
            <View style={styles.members}>
              <MemberProgress club={club} clubBook={clubBook} book={book} />
            </View>

            {needsShelving ? (
              <View style={styles.shelve}>
                <Text variant="small" color="textSecondary">
                  {t().club.notShelved}
                </Text>
                <Button
                  variant="secondary"
                  label={t().book.addToShelf}
                  onPress={() => {
                    setStatus(book.id, 'reading');
                    showToast(t().book.added);
                  }}
                />
              </View>
            ) : null}
          </Section>
        </>
      ) : null}

      {clubBook && book ? (
        <>
          <View style={styles.rule} />
          <Section
            title={t().club.pageNotes}
            action={{
              label: notes.length ? t().club.allAndWrite : t().club.writeNote,
              onPress: () => router.push({ pathname: '/club/[id]/notes', params: { id: club.id } }),
            }}
          >
            {open.slice(-3).map((note) => (
              <View key={note.id} style={styles.note}>
                <Avatar uri={note.friend.avatarUri} name={note.friend.name} size={32} />
                <View style={styles.noteBody}>
                  <View style={styles.noteHead}>
                    <Text variant="label">{note.userId === state.userId ? t().common.you : note.friend.name}</Text>
                    <Text variant="hand" color="textSecondary">
                      {t().common.page(note.page)}
                    </Text>
                  </View>
                  <Text variant="small" numberOfLines={3}>
                    {note.text}
                  </Text>
                </View>
              </View>
            ))}
            {notes.length === 0 ? (
              <Text variant="small" color="textSecondary">
                {t().club.notesEmpty}
              </Text>
            ) : null}
            {sealed > 0 ? (
              <View style={styles.sealed}>
                <Icon name="lock" size={16} color="textSecondary" />
                <Text variant="small" color="textSecondary" style={styles.sealedText}>
                  {t().club.sealed(sealed)}
                </Text>
              </View>
            ) : null}
          </Section>
        </>
      ) : null}

      {club.past.length ? (
        <>
          <View style={styles.rule} />
          <Section title={t().club.past} note={t().common.books(club.past.length)}>
            <View style={styles.past}>
              {club.past.map((past) => {
                const pastBook = bookById(past.bookId);
                return pastBook ? (
                  <Pressable
                    key={past.id}
                    accessibilityRole="button"
                    accessibilityLabel={t().club.pastNotesLabel(pastBook.title)}
                    onPress={() => router.push({ pathname: '/club/[id]/notes', params: { id: club.id, book: past.id } })}
                    style={({ pressed }) => pressed && styles.pressed}
                  >
                    <BookCover book={pastBook} width={64} />
                  </Pressable>
                ) : null;
              })}
            </View>
          </Section>
        </>
      ) : null}

      <View style={styles.rule} />

      <View style={styles.actions}>
        {owner ? (
          <Button
            variant="secondary"
            label={clubBook ? t().club.doneNext : t().club.pickNext}
            onPress={() => router.push({ pathname: '/club/[id]/next', params: { id: club.id } })}
          />
        ) : null}
        <Button
          variant="quiet"
          label={owner ? t().club.close : t().club.leave}
          onPress={async () => {
            const ok = owner
              ? await confirm(t().club.closeTitle, t().club.closeBody, t().club.closeConfirm)
              : await confirm(t().club.leaveTitle, club.isPublic ? t().club.leaveBodyOpen : t().club.leaveBody, t().club.leaveConfirm);
            if (!ok) return;
            try {
              await (owner ? deleteClub(club.id) : leaveClub(club.id));
              goBack('/clubs');
            } catch {
              showToast(t().club.failed);
            }
          }}
        />
        {owner ? null : (
          <Button
            variant="quiet"
            label={t().safety.reportClub}
            onPress={() => setReporting({ kind: 'club', id: club.id, person: clubPerson(club.owner, state) })}
          />
        )}
      </View>
      <SafetySheet target={reporting} onClose={() => setReporting(null)} />
    </Screen>
  );
}

// Why the owner's change to the club was not saved, in their words: the
// club was closed after a report, the account is suspended, or the network.
function clubRefusal(error: Error) {
  if (error.message?.includes('Club moderated')) return t().club.moderated;
  return suspendedOr(error, t().club.failed);
}

// The café's own warm dark, for what sits on its picture.
const ROOM_DARK = '#2A1A10';

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  // The line between sections, edge to edge of the text column.
  rule: {
    height: 1,
    backgroundColor: colors.border,
  },
  room: {
    height: 128,
    borderRadius: radii.frame,
    overflow: 'hidden',
    backgroundColor: ROOM_DARK,
  },
  roomPicture: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  // A dark band along the bottom of the picture, for its words.
  roomShade: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: 'rgba(42,26,16,0.72)',
  },
  roomText: {
    flex: 1,
  },
  roomInk: {
    color: '#FBEFD9',
  },
  roomDim: {
    opacity: 0.8,
  },
  roomGo: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: '#FBEFD9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  unread: {
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: -spacing.lg,
  },
  headBlock: {
    gap: spacing.md,
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  heroText: {
    flex: 1,
    gap: 3,
  },
  clubName: {
    fontSize: 24,
    lineHeight: 29,
  },
  facts: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  factText: {
    flexShrink: 1,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  faces: {
    flexDirection: 'row',
  },
  face: {
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.background,
  },
  faceOverlap: {
    marginLeft: -8,
  },
  // The code on a ticket: a dashed edge, the letters spaced out to read aloud.
  ticket: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xl,
    borderRadius: radii.control,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.background,
  },
  code: {
    letterSpacing: 6,
  },
  seats: {
    gap: spacing.sm,
  },
  whoJoins: {
    marginTop: spacing.md,
  },
  members: {
    paddingTop: spacing.sm,
  },
  pressed: {
    opacity: 0.7,
  },
  shelve: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.control,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  chat: {
    gap: spacing.sm,
  },
  chatLine: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
  },
  chatLineMine: {
    justifyContent: 'flex-end',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    borderRadius: 16,
    gap: 1,
  },
  bubbleMine: {
    backgroundColor: colors.accent,
    borderBottomRightRadius: 5,
  },
  bubbleTheirs: {
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 5,
  },
  bubbleSealed: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  sealedLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  // Looks like the chat's own box; a tap opens the chat.
  write: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingLeft: spacing.lg,
    paddingRight: 6,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
  },
  writeText: {
    flex: 1,
  },
  writeGo: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    flexDirection: 'row',
    gap: spacing.md,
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
  sealed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  sealedText: {
    flex: 1,
  },
  past: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  actions: {
    gap: spacing.sm,
  },
}));
