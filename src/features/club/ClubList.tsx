import { router } from 'expo-router';
import { View } from 'react-native';

import { Avatar, Card, EmptyState, Icon, ListGroup, ListRow, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { useLibrary } from '@/features/library/libraryStore';
import { daysBetween, todayIso } from '@/lib/dates';
import { colors, radii, spacing, themed } from '@/theme';

import { type Club, clubPerson, pageOf, unreadIn, useClubs } from './clubStore';

export function daysLeftLabel(endsOn?: string): string | null {
  if (!endsOn) return null;
  const left = daysBetween(todayIso(), endsOn);
  if (left > 1) return `${left} gün kaldı`;
  if (left === 1) return 'Yarın bitiyor';
  if (left === 0) return 'Bugün bitiyor';
  return 'Süre doldu';
}

// The reader's clubs, on the Kulüp tab.
export function ClubList() {
  const state = useClubs();
  useLibrary();

  return (
    <View style={styles.root}>
      {state.clubs.length ? (
        <View style={styles.cards}>
          {state.clubs.map((club) => (
            <ClubCard key={club.id} club={club} />
          ))}
        </View>
      ) : (
        <EmptyState
          title={state.loaded ? 'Henüz bir kulübün yok' : 'Kulüpler yükleniyor…'}
          body="Birkaç arkadaşınla aynı kitabı oku. Kimin hangi sayfada olduğunu görün, notlar sayfasına gelene kadar mühürlü kalsın."
        />
      )}

      <ListGroup>
        <ListRow
          leading="plus"
          title="Kulüp kur"
          subtitle="Bir kitap seç, arkadaşlarını çağır"
          onPress={() => router.push('/club/new')}
        />
        <ListRow
          leading="friends"
          title="Davet koduyla katıl"
          subtitle="Arkadaşının paylaştığı kodu gir"
          onPress={() => router.push('/club/join')}
        />
      </ListGroup>
    </View>
  );
}

function ClubCard({ club }: { club: Club }) {
  const state = useClubs();
  const book = club.current ? bookById(club.current.bookId) : undefined;
  const myPage = book && state.userId ? pageOf(state.userId, book.id, state) : 0;
  const left = daysLeftLabel(club.current?.endsOn);
  const unread = unreadIn(club.id, state);
  const done = book && book.pages ? Math.min(1, myPage / book.pages) : 0;

  return (
    <Card
      accessibilityLabel={`${club.name} kulübü${unread ? `, ${unread} yeni mesaj` : ''}`}
      onPress={() => router.push({ pathname: '/club/[id]', params: { id: club.id } })}
      style={styles.card}
    >
      <View style={styles.top}>
        {book ? <BookCover book={book} width={64} /> : null}
        <View style={styles.body}>
          <Text variant="eyebrow" color="textSecondary" numberOfLines={1}>
            {club.name}
          </Text>
          {/* The interface's own sans here, not the book serif: the card is
              about the club reading together, not the book alone. */}
          <Text variant="subheading" numberOfLines={2}>
            {book?.title ?? 'Sıradaki kitap seçilmedi'}
          </Text>
          {book ? (
            <Text variant="small" color="textSecondary" numberOfLines={1}>
              {book.author}
            </Text>
          ) : null}
        </View>
        <View style={styles.end}>
          {unread ? (
            <View style={styles.unread}>
              <Text variant="caption" color="textOnAccent">
                {unread > 99 ? '99+' : unread}
              </Text>
            </View>
          ) : null}
          <Icon name="chevronRight" size={18} color="textMuted" />
        </View>
      </View>

      {book ? (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${done * 100}%` }]} />
        </View>
      ) : null}

      <View style={styles.foot}>
        <View style={styles.faces}>
          {club.members.slice(0, 5).map((member, index) => {
            const friend = clubPerson(member.userId, state);
            return (
              <View key={member.userId} style={[styles.face, index > 0 && styles.faceOverlap]}>
                <Avatar uri={friend.avatarUri} name={friend.name} size={24} />
              </View>
            );
          })}
          <Text variant="caption" color="textMuted" style={styles.count}>
            {club.members.length} okur
          </Text>
        </View>
        {book ? (
          <Text variant="caption" color="textSecondary">
            {[`s. ${myPage} / ${book.pages}`, left].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.xl,
  },
  cards: {
    gap: spacing.md,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  card: {
    gap: spacing.lg,
  },
  end: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  track: {
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  faces: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  face: {
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  faceOverlap: {
    marginLeft: -8,
  },
  count: {
    marginLeft: spacing.sm,
  },
  unread: {
    minWidth: 20,
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
}));
