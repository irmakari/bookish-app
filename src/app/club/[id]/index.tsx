import * as Linking from 'expo-linking';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, Pressable, Share, View } from 'react-native';

import {
  Avatar,
  BackButton,
  Button,
  Card,
  confirm,
  EmptyState,
  Icon,
  IconButton,
  PageHeader,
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
import { daysLeftLabel } from '@/features/club/ClubList';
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
  unreadIn,
  useClubs,
} from '@/features/club/clubStore';
import { MemberProgress } from '@/features/club/MemberProgress';
import { useMySitting, useRoom } from '@/features/club/roomStore';
import { setStatus, useLibrary } from '@/features/library/libraryStore';
import { goBack } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';

async function invite(club: Club) {
  const link = Linking.createURL('/club/join', { queryParams: { code: club.inviteCode } });
  const message = `“${club.name}” kitap kulübüne gel, birlikte okuyalım: ${link}\nDavet kodu: ${club.inviteCode}`;
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share) {
      await navigator.clipboard.writeText(message);
      showToast('Davet kopyalandı');
      return;
    }
    await Share.share({ message });
  } catch {
    showToast(`Davet kodu: ${club.inviteCode}`);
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
          title={state.loaded ? 'Bu kulübü göremiyorsun' : 'Kulüp yükleniyor…'}
          body={state.loaded ? 'Kulüpten ayrılmış olabilirsin ya da kulüp kapatılmış olabilir.' : undefined}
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
  const chat = messagesFor(club.id, state).slice(-2);
  const unread = unreadIn(club.id, state);

  const openChat = () => router.push({ pathname: '/club/[id]/chat', params: { id: club.id } });

  // Every block starts on the page's own left edge, under the same section
  // title, with a hairline between blocks: one straight line down the page.
  return (
    <Screen scroll contentStyle={styles.content} onRefresh={refreshClubs}>
      <BackButton />
      <PageHeader
        style={styles.header}
        eyebrow="Kitap kulübü"
        title={club.name}
        subtitle={
          <View style={styles.headerMore}>
            {club.about ? <Text color="textSecondary">{club.about}</Text> : null}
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
                {club.members.length} okur
              </Text>
            </View>
          </View>
        }
        actions={<IconButton plain icon="share" label="Arkadaşlarını çağır" onPress={() => setInviting(true)} />}
      />

      {/* The club's reading room, and who is in it now. */}
      <ListGroup>
        <ListRow
          leading="lamp"
          title="Okuma odası"
          subtitle={
            mySitting?.clubId === club.id
              ? 'Odadasın · okumaya dön'
              : inRoom.length
                ? `Şu an ${inRoom.length} kişi okuyor`
                : 'Kulübün kitap kafesi · şimdilik boş'
          }
          // The first time, the reader makes their avatar on the way in.
          onPress={() =>
            savedAvatar
              ? router.push({ pathname: '/club/[id]/room', params: { id: club.id } })
              : router.push({ pathname: '/avatar', params: { first: '1', club: club.id } })
          }
        />
      </ListGroup>

      {/* Until someone else joins, inviting is the next step. */}
      {club.members.length === 1 ? (
        <ListGroup>
          <ListRow
            leading="addFriend"
            title="Arkadaşlarını çağır"
            subtitle="Kodla ya da linkle davet et"
            onPress={() => setInviting(true)}
          />
        </ListGroup>
      ) : null}

      <Sheet
        visible={inviting}
        onClose={() => setInviting(false)}
        title="Arkadaşlarını çağır"
        subtitle="Kodu söyle ya da linki gönder. Kulüp › Davet koduyla katıl’dan girerler."
      >
        <View style={styles.ticket}>
          <Text variant="eyebrow" color="textSecondary">
            Davet kodu
          </Text>
          <Text variant="display" selectable style={styles.code}>
            {club.inviteCode}
          </Text>
          <Text variant="caption" color="textMuted">
            Basılı tutup kopyalayabilirsin
          </Text>
        </View>
        <Button label="Davet linkini paylaş" onPress={() => invite(club)} />
      </Sheet>

      <View style={styles.rule} />

      {clubBook && book ? (
        <Section title="Şu an okuyoruz" note={left || undefined}>
          <Card outline padded={false} style={styles.bookCard}>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Kitabın sayfasını açar"
              onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id, closed: '1' } })}
              style={({ pressed }) => [styles.book, pressed && styles.pressed]}
            >
              <BookCover book={book} width={64} />
              <View style={styles.bookText}>
                <Text variant="bookTitleSmall" numberOfLines={2} style={styles.bookTitle}>
                  {book.title}
                </Text>
                <Text variant="small" color="textSecondary" numberOfLines={1}>
                  {book.author}
                </Text>
                <Text variant="caption" color="textMuted">
                  {book.pages} sayfa
                </Text>
              </View>
              <Icon name="chevronRight" size={18} color="textMuted" />
            </Pressable>

            <View style={styles.cardRule} />

            <View style={styles.members}>
              <MemberProgress club={club} clubBook={clubBook} book={book} />
            </View>
          </Card>

          {needsShelving ? (
            <View style={styles.shelve}>
              <Text variant="small" color="textSecondary">
                Bu kitap rafında okunuyor olarak yok, ilerlemen burada görünmez.
              </Text>
              <Button
                variant="secondary"
                label="Rafıma ekle"
                onPress={() => {
                  setStatus(book.id, 'reading');
                  showToast('Rafına eklendi');
                }}
              />
            </View>
          ) : null}
        </Section>
      ) : (
        <Section title="Şu an okuyoruz">
          <Text color="textSecondary">Kulübün şu an okuduğu bir kitap yok.</Text>
        </Section>
      )}

      <View style={styles.rule} />

      <Section title="Sohbet" action={{ label: unread ? `${unread} yeni mesaj` : 'Sohbete git', onPress: openChat }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Sohbet${unread ? `, ${unread} yeni mesaj` : ''}`}
          onPress={openChat}
          style={({ pressed }) => [styles.chat, pressed && styles.pressed]}
        >
          {chat.length === 0 ? (
            <Text variant="small" color="textSecondary">
              Henüz kimse yazmadı. İlk mesajı sen at.
            </Text>
          ) : (
            chat.map((message) => {
              const mine = message.userId === state.userId;
              const ahead = !mine && !!clubBook && message.clubBookId === clubBook.id && message.page > myPage;
              return (
                <View key={message.id} style={styles.chatLine}>
                  <Avatar uri={message.friend.avatarUri} name={message.friend.name} size={32} />
                  <View style={styles.chatBody}>
                    <Text variant="label">{mine ? 'Sen' : message.friend.name}</Text>
                    <Text variant="small" color={ahead ? 'textMuted' : 'textSecondary'} numberOfLines={2}>
                      {ahead ? `s. ${message.page} · senden ileride` : message.text}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </Pressable>
      </Section>

      {clubBook && book ? (
        <>
          <View style={styles.rule} />
          <Section
            title="Sayfa notları"
            action={{
              label: notes.length ? 'Tümü ve yaz' : 'Not yaz',
              onPress: () => router.push({ pathname: '/club/[id]/notes', params: { id: club.id } }),
            }}
          >
            {open.slice(-3).map((note) => (
              <View key={note.id} style={styles.note}>
                <Avatar uri={note.friend.avatarUri} name={note.friend.name} size={32} />
                <View style={styles.noteBody}>
                  <View style={styles.noteHead}>
                    <Text variant="label">{note.userId === state.userId ? 'Sen' : note.friend.name}</Text>
                    <Text variant="hand" color="textSecondary">
                      s. {note.page}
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
                Henüz not yok. Okurken aklına geleni bulunduğun sayfaya iğnele.
              </Text>
            ) : null}
            {sealed > 0 ? (
              <View style={styles.sealed}>
                <Icon name="lock" size={16} color="textSecondary" />
                <Text variant="small" color="textSecondary" style={styles.sealedText}>
                  {sealed} not ileride seni bekliyor, o sayfaya gelince açılacak.
                </Text>
              </View>
            ) : null}
          </Section>
        </>
      ) : null}

      {club.past.length ? (
        <>
          <View style={styles.rule} />
          <Section title="Birlikte okuduklarımız" note={`${club.past.length} kitap`}>
            <View style={styles.past}>
              {club.past.map((past) => {
                const pastBook = bookById(past.bookId);
                return pastBook ? (
                  <Pressable
                    key={past.id}
                    accessibilityRole="button"
                    accessibilityLabel={pastBook.title}
                    onPress={() => router.push({ pathname: '/book/[id]', params: { id: pastBook.id } })}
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
            label={clubBook ? 'Bitirdik, sıradaki kitap' : 'Sıradaki kitabı seç'}
            onPress={() => router.push({ pathname: '/club/[id]/next', params: { id: club.id } })}
          />
        ) : null}
        <Button
          variant="quiet"
          label={owner ? 'Kulübü kapat' : 'Kulüpten ayrıl'}
          onPress={async () => {
            const ok = owner
              ? await confirm('Kulüp kapatılsın mı?', 'Kulüp, üyelikler ve tüm notlar herkes için silinir. Geri alınamaz.', 'Kapat')
              : await confirm('Kulüpten ayrılsın mı?', 'Yeniden katılmak için davet kodu gerekir.', 'Ayrıl');
            if (!ok) return;
            try {
              await (owner ? deleteClub(club.id) : leaveClub(club.id));
              goBack('/clubs');
            } catch {
              showToast('Olmadı. İnternetini kontrol et.');
            }
          }}
        />
      </View>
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
  headerMore: {
    gap: spacing.sm,
    marginTop: spacing.xs,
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
  // The line between blocks, edge to edge of the text column.
  rule: {
    height: 1,
    backgroundColor: colors.border,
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
  // The book and everyone's place in it, one block on the page.
  bookCard: {
    overflow: 'hidden',
  },
  book: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
  },
  bookText: {
    flex: 1,
    gap: 2,
  },
  bookTitle: {
    fontSize: 19,
    lineHeight: 24,
  },
  cardRule: {
    height: 1,
    marginHorizontal: spacing.lg,
    backgroundColor: colors.border,
  },
  pressed: {
    opacity: 0.7,
  },
  members: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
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
    gap: spacing.md,
  },
  chatLine: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  chatBody: {
    flex: 1,
    gap: 2,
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
