import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Avatar, Icon, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { useLibrary } from '@/features/library/libraryStore';
import { daysBetween, todayIso } from '@/lib/dates';
import { colors, radii, spacing, themed } from '@/theme';

import { type Club, type ClubBook, clubPerson, pageOf, useClubs } from './clubStore';
import { t } from '@/i18n';

// The page the club should be on today, if it read evenly to its end date.
export function pageDueToday(clubBook: ClubBook, book: Book): number | null {
  if (!clubBook.endsOn) return null;
  const span = daysBetween(clubBook.startsOn, clubBook.endsOn);
  if (span <= 0) return book.pages;
  const gone = Math.min(span, Math.max(0, daysBetween(clubBook.startsOn, todayIso())));
  return Math.round((book.pages * gone) / span);
}

// Everyone in the club with a bookmark at the page they are on, furthest
// first. A faint line marks where the club should be by today.
export function MemberProgress({ club, clubBook, book }: { club: Club; clubBook: ClubBook; book: Book }) {
  const state = useClubs();
  useLibrary();
  const due = pageDueToday(clubBook, book);
  const rows = club.members
    .map((member) => ({ ...member, friend: clubPerson(member.userId, state), page: pageOf(member.userId, book.id, state) }))
    .sort((a, b) => b.page - a.page);

  return (
    <View style={styles.root}>
      {rows.map((row) => {
        const share = book.pages ? Math.min(1, row.page / book.pages) : 0;
        const mine = row.userId === state.userId;
        return (
          <Pressable
            key={row.userId}
            accessibilityRole="button"
            accessibilityLabel={t().club.memberLabel(mine ? t().common.you : row.friend.name, row.page, book.pages)}
            onPress={() =>
              mine
                ? router.push({ pathname: '/book/[id]', params: { id: book.id } })
                : router.push({ pathname: '/friend/[id]', params: { id: row.userId } })
            }
            style={styles.row}
          >
            <Avatar uri={row.friend.avatarUri} name={row.friend.name} size={32} />
            <View style={styles.body}>
              <View style={styles.head}>
                <Text variant="label" numberOfLines={1} style={styles.name}>
                  {mine ? t().common.you : row.friend.name}
                  {row.role === 'owner' ? <Text variant="caption" color="textMuted">{'  '}{t().club.founder}</Text> : null}
                </Text>
                <Text variant="hand" color="textSecondary">
                  {share >= 1 ? t().club.finished : t().common.page(row.page)}
                </Text>
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${share * 100}%` }]} />
                {due !== null && book.pages ? (
                  <View style={[styles.due, { left: `${Math.min(1, due / book.pages) * 100}%` }]} />
                ) : null}
                <View style={[styles.mark, { left: `${share * 100}%` }]}>
                  <Icon name="bookmark" size={14} color={mine ? 'accent' : 'textSecondary'} strokeWidth={2} />
                </View>
              </View>
            </View>
          </Pressable>
        );
      })}
      {due ? (
        <View style={styles.legend}>
          <View style={styles.legendMark} />
          <Text variant="caption" color="textMuted">
            {t().club.due(due)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.lg,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  legendMark: {
    width: 2,
    height: 12,
    borderRadius: 1,
    backgroundColor: colors.borderStrong,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  body: {
    flex: 1,
    gap: 10,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: {
    flexShrink: 1,
  },
  track: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
  },
  fill: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  due: {
    position: 'absolute',
    top: -4,
    width: 2,
    height: 14,
    marginLeft: -1,
    borderRadius: 1,
    backgroundColor: colors.borderStrong,
  },
  mark: {
    position: 'absolute',
    top: -9,
    marginLeft: -7,
  },
}));
