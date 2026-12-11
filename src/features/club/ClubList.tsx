import { router } from 'expo-router';
import { View } from 'react-native';

import { Avatar, Card, EmptyState, Icon, ListGroup, ListRow, showToast, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { useLibrary } from '@/features/library/libraryStore';
import { colors, radii, spacing, themed } from '@/theme';

import { daysLeftLabel } from './clubDates';
import { type Club, clubPerson, foundedClubs, MAX_FOUNDED_CLUBS, type OpenClub, pageOf, unreadIn, useClubs } from './clubStore';
import { t } from '@/i18n';
import { track } from '@/lib/track';

export type ClubView = 'mine' | 'discover';

// The Kulüp tab: the reader's own clubs, or the open ones they could join.
export function ClubList({ view }: { view: ClubView }) {
  const state = useClubs();
  useLibrary();

  if (view === 'discover') {
    return state.openClubs.length ? (
      <View style={styles.cards}>
        <Text variant="small" color="textSecondary">
          {t().clubs.openNote}
        </Text>
        {state.openClubs.map((club) => (
          <OpenClubCard key={club.id} club={club} />
        ))}
      </View>
    ) : (
      <EmptyState title={t().clubs.openEmptyTitle} body={t().clubs.openEmptyBody} />
    );
  }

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
          title={state.loaded ? t().clubs.emptyTitle : t().clubs.loading}
          body={state.loaded ? t().clubs.emptyBody : undefined}
        />
      )}

      <ListGroup>
        <ListRow
          leading="plus"
          title={t().clubs.create}
          subtitle={t().clubs.createDetail}
          onPress={() => {
            // Said before the three steps, not after them.
            if (foundedClubs(state) >= MAX_FOUNDED_CLUBS) {
              track('club_limit', { per: 'found' });
              showToast(t().club.tooManyFounded);
              return;
            }
            router.push('/club/new');
          }}
        />
        <ListRow
          leading="friends"
          title={t().clubs.join}
          subtitle={t().clubs.joinDetail}
          onPress={() => router.push('/club/join')}
        />
      </ListGroup>
    </View>
  );
}

function OpenClubCard({ club }: { club: OpenClub }) {
  const book = club.bookId ? bookById(club.bookId) : undefined;
  const left = daysLeftLabel(club.endsOn);
  return (
    <Card
      outline
      accessibilityLabel={t().clubs.openA11y(club.name)}
      onPress={() => router.push({ pathname: '/club/join', params: { open: club.id } })}
      style={styles.top}
    >
      {book ? <BookCover book={book} width={48} /> : null}
      <View style={styles.body}>
        <Text variant="subheading" numberOfLines={1}>
          {club.name}
        </Text>
        <Text variant="small" color="textSecondary" numberOfLines={1}>
          {book ? `${book.title} · ${book.author}` : t().clubs.noBook}
        </Text>
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {[t().clubs.readersOf(club.members, club.seats), left].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <Icon name="chevronRight" size={18} color="textMuted" />
    </Card>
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
      accessibilityLabel={t().clubs.cardA11y(club.name, unread)}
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
            {book?.title ?? t().clubs.noBook}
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
            {t().clubs.readers(club.members.length)}
          </Text>
        </View>
        {book ? (
          <Text variant="caption" color="textSecondary">
            {[t().common.pageOf(myPage, book.pages), left].filter(Boolean).join(' · ')}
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
