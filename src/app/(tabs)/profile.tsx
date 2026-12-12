import { router } from 'expo-router';
import { SectionSlide, SwipePages } from '@/components/navigation/SwipePages';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  Avatar,
  Button,
  Card,
  CardHeader,
  Icon,
  IconButton,
  ListGroup,
  ListRow,
  Screen,
  StarRating,
  Tabs,
  Text,
} from '@/components/ui';
import {
  daysOfMonth,
  mainBook,
  monthNames,
  monthStats,
  paintedDays,
  TODAY,
  weekday,
  weekdayInitials,
  wrappedYear,
  YEAR,
  yearInBooks,
} from '@/data/readingLog';
import { everyRating } from '@/data/stats';
import { BookCover } from '@/features/book/BookCover';
import { ChallengesCard } from '@/features/challenges/ChallengesCard';
import { ListsCard } from '@/features/lists/ListsCard';
import { useFeedState } from '@/features/feed/feedStore';
import { useLibrary } from '@/features/library/libraryStore';
import { useProfile } from '@/features/profile/profileStore';
import { QuoteStrip } from '@/features/profile/QuoteStrip';
import { useInbox } from '@/features/notifications/inboxStore';
import { locale, t } from '@/i18n';
import { WishlistCard } from '@/features/wishlist/WishlistCard';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { usePaintings } from '@/features/year/paintingChoice';
import { StampShelf } from '@/features/stats/StampShelf';
import { WeekCandles } from '@/features/year/WeekCandles';
import { daysLeftInYear, noHurry } from '@/lib/goalPace';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed, withAlpha } from '@/theme';

// The profile's sections, in the order of its tabs and of a sideways swipe.
const TABS = ['summary', 'collection', 'lists'] as const;
type ProfileTab = (typeof TABS)[number];

export default function ProfileScreen() {
  // Drawn again when the day turns over.
  useToday();
  const profile = useProfile();
  const social = useFeedState();
  const library = useLibrary();
  const year = yearInBooks();
  // In January the card offers last year's story.
  const storyYear = wrappedYear();
  const story = storyYear === YEAR ? year : yearInBooks(storyYear);
  const GOAL = profile.goal;
  const done = Math.min(1, year.finished.length / GOAL);
  const { unread } = useInbox();
  const [tab, setTab] = useState<ProfileTab>('summary');
  // December and January: the year's story shows at the foot of the summary.
  const month = Number(TODAY.slice(5, 7));
  const wrappedSeason = month === 12 || month === 1;
  const quotes = Object.entries(library.entries)
    .flatMap(([bookId, entry]) => entry.quotes.map((quote) => ({ ...quote, bookId })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 12);

  return (
    <SwipePages tab="profile" pages={{ count: TABS.length, index: TABS.indexOf(tab), onChange: (i) => setTab(TABS[i] ?? 'summary') }}>
      <Screen scroll contentStyle={styles.content}>
        <View style={styles.topActions}>
          <View>
            <IconButton
              plain
              icon="bell"
              label={unread ? t().profile.notificationsNew(unread) : t().profile.notifications}
              onPress={() => router.push('/notifications')}
            />
            {unread ? <View pointerEvents="none" style={styles.unreadDot} /> : null}
          </View>
          <IconButton plain icon="more" label={t().settings.title} onPress={() => router.push('/settings')} />
        </View>
        <View style={styles.header}>
          <Avatar uri={profile.avatarUri} name={profile.name} size={72} />
          <View style={styles.headerText}>
            <View style={styles.nameRow}>
              <Text variant="title" style={styles.name} numberOfLines={1}>
                {profile.name}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t().profile.edit}
                hitSlop={spacing.md}
                onPress={() => router.push('/settings/profile')}
                style={({ pressed }) => pressed && styles.pressed}
              >
                <Icon name="edit" size={18} color="textMuted" />
              </Pressable>
            </View>
            <Text variant="small" color="textSecondary">
              {[profile.handle ? `@${profile.handle}` : '', profile.city].filter(Boolean).join(' · ')}
            </Text>
            <View style={styles.counts}>
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/people', params: { tab: 'followers' } })}>
                <Text variant="label">
                  {social.followers.length} <Text variant="label" color="textSecondary">{t().profile.followers(social.followers.length)}</Text>
                </Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/people', params: { tab: 'following' } })}>
                <Text variant="label">
                  {social.following.length} <Text variant="label" color="textSecondary">{t().profile.following}</Text>
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
        {profile.bio ? <Text color="textSecondary">{profile.bio}</Text> : null}

        <Tabs
          options={[
            { value: 'summary', label: t().profile.tabSummary },
            { value: 'collection', label: t().profile.tabCollection },
            { value: 'lists', label: t().profile.tabLists },
          ]}
          value={tab}
          onChange={setTab}
        />

        <SectionSlide index={TABS.indexOf(tab)} style={styles.content}>
          {(at) => {
            const open = TABS[at];
            return (
              <>
                {open === 'summary' ? (
                  <>
                    <WeekCandles />

                    <Card onPress={() => router.push('/goal')}>
                      <CardHeader
                        kicker={t().year.goalEyebrow(YEAR)}
                        title={t().year.goalTitle(year.finished.length, GOAL)}
                        trailing={
                          <Text variant="subheading" color="textSecondary">
                            {t().profile.percent(Math.round(done * 100))}
                          </Text>
                        }
                      />
                      <View style={styles.goalTrack}>
                        <View style={[styles.goalFill, { width: `${done * 100}%` }]} />
                      </View>
                      <Text variant="small" color="textSecondary">
                        {year.pages ? t().profile.pagesRead(year.pages.toLocaleString(locale())) : ''}
                        {year.finished.length >= GOAL
                          ? t().profile.goalReached
                          : t().profile.goalLeft(GOAL - year.finished.length, noHurry(GOAL - year.finished.length, daysLeftInYear(TODAY)))}
                      </Text>
                      {profile.monthlyGoal ? <MonthlyGoal goal={profile.monthlyGoal} /> : null}
                      {year.finished.length ? (
                        <View style={styles.goalMore}>
                          <Text variant="label" color="accent">
                            {t().profile.finishedBooks}
                          </Text>
                          <Icon name="chevronRight" size={14} color="accent" strokeWidth={2} />
                        </View>
                      ) : null}
                    </Card>

                    <ChallengesCard />

                    <Card onPress={() => router.push('/calendar')}>
                      <CardHeader
                        kicker={t().year.calendar}
                        title={monthNames[Number(TODAY.slice(5, 7)) - 1]}
                        trailing={<Icon name="chevronRight" size={18} color="textMuted" />}
                      />
                      <MiniMonth />
                    </Card>

                    <ListGroup>
                      <ListRow title={t().profile.allStats} onPress={() => router.push('/stats')} />
                    </ListGroup>
                    {/* The year's story, while it is the season for it. */}
                    {wrappedSeason ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => router.push('/wrapped')}
                        style={({ pressed }) => [styles.wrapped, pressed && styles.pressed]}
                      >
                        <View style={styles.wrappedSpines}>
                          {story.palette.map((book, index) => (
                            <View
                              key={book.id}
                              style={{
                                width: 10,
                                height: 46 + ((index * 23) % 22),
                                backgroundColor: book.spine,
                                borderTopLeftRadius: 2,
                                borderTopRightRadius: 2,
                              }}
                            />
                          ))}
                        </View>
                        <Text variant="eyebrow" color="heroActionText" style={styles.dim}>
                          {story.finished.length ? t().profile.wrappedReady : t().profile.wrapped}
                        </Text>
                        <Text variant="bookTitle" color="heroActionText">
                          {storyYear} Wrapped
                        </Text>
                        <View style={styles.wrappedRow}>
                          <Text variant="small" color="heroActionText" style={styles.dim}>
                            {story.finished.length
                              ? t().profile.wrappedYear(story.finished.length, story.hours)
                              : t().profile.wrappedEmpty}
                          </Text>
                          <View style={styles.wrappedGo}>
                            <Icon name="chevronRight" size={18} color="heroAction" strokeWidth={2} />
                          </View>
                        </View>
                      </Pressable>
                    ) : null}
                  </>
                ) : null}

                {open === 'collection' ? (
                  <>
                    {/* The month's painting and its board each have a page of their own. */}
                    <View style={styles.pair}>
                      <PaintingCard />
                      <BoardCard />
                    </View>

                    <StampShelf />

                    <RatingsCard />

                    <ListGroup>
                      <ListRow
                        title={t().profile.inventory}
                        subtitle={t().profile.inventoryBody}
                        onPress={() => router.push('/inventory')}
                      />
                      {wrappedSeason ? null : (
                        <ListRow
                          title={`${storyYear} Wrapped`}
                          subtitle={story.finished.length ? t().profile.wrappedYear(story.finished.length, 0) : t().profile.wrappedEmpty}
                          onPress={() => router.push('/wrapped')}
                        />
                      )}
                    </ListGroup>
                  </>
                ) : null}

                {open === 'lists' ? (
                  <>
                    <WishlistCard />

                    <ListsCard />

                    <Card>
                      <CardHeader kicker={t().profile.quotesEyebrow} title={t().profile.quotesTitle} />
                      {quotes.length === 0 ? (
                        <View style={styles.noQuotes}>
                          <Text variant="small" color="textSecondary">
                            {t().profile.noQuotes}
                          </Text>
                          <Button variant="secondary" label={t().profile.addQuote} onPress={() => router.push('/add/quote')} />
                        </View>
                      ) : (
                        <QuoteStrip quotes={quotes} />
                      )}
                    </Card>
                  </>
                ) : null}
              </>
            );
          }}
        </SectionSlide>
      </Screen>
    </SwipePages>
  );
}

// This month, read when drawn so it follows the day.
const thisYear = () => Number(TODAY.slice(0, 4));
const thisMonth = () => Number(TODAY.slice(5, 7)) - 1;

// The month's goal under the year's: books finished this month against it.
function MonthlyGoal({ goal }: { goal: number }) {
  const month = Number(TODAY.slice(5, 7)) - 1;
  const finished = monthStats(YEAR, month).finished.length;
  const share = Math.min(1, finished / goal);
  return (
    <View style={styles.monthly}>
      <View style={styles.monthlyHead}>
        <Text variant="label">
          {t().profile.monthly(monthNames[month], finished, goal)}
        </Text>
        <Text variant="caption" color="textSecondary">
          {finished >= goal ? t().profile.monthlyDone : t().profile.monthlyLeft(goal - finished)}
        </Text>
      </View>
      <View style={styles.goalTrack}>
        <View style={[styles.goalFill, { width: `${share * 100}%` }]} />
      </View>
    </View>
  );
}

// The books the reader gave stars to, best first, as a row of covers.
function RatingsCard() {
  const rated = everyRating();
  const average = rated.length ? rated.reduce((sum, item) => sum + item.rating, 0) / rated.length : 0;
  return (
    <Card onPress={() => router.push({ pathname: '/ratings', params: { period: 'all' } })}>
      <CardHeader
        kicker={t().profile.ratings}
        title={rated.length ? t().common.books(rated.length) : t().profile.noRatings}
        subtitle={
          rated.length
            ? t().profile.ratingsAverage(average.toLocaleString(locale(), { maximumFractionDigits: 1 }))
            : t().profile.ratingsEmpty
        }
        trailing={<Icon name="chevronRight" size={18} color="textMuted" />}
      />
      {rated.length ? (
        <View style={styles.rated}>
          {rated.slice(0, 5).map((item) => (
            <View key={item.book.id} style={styles.ratedItem}>
              <BookCover book={item.book} width={48} />
              <StarRating value={item.rating} size={9} />
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

// This month's painting, as far as it has got.
function PaintingCard() {
  const [width, setWidth] = useState(0);
  const painting = usePaintings()(thisYear(), thisMonth());
  const days = daysOfMonth(thisYear(), thisMonth());
  const painted = paintedDays(thisYear(), thisMonth());
  return (
    <Card onPress={() => router.push('/painting')} style={styles.half}>
      <CardHeader kicker={t().profile.painting} title={t().story.paintingDays(painted, days.length)} />
      <View style={styles.preview} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? (
          <PaintingCanvas painting={painting} days={days.length} painted={painted} width={width} small label={painting.title} />
        ) : null}
      </View>
    </Card>
  );
}

// The books finished this month, fanned like pinned photos.
function BoardCard() {
  const { finished } = monthStats(thisYear(), thisMonth());
  return (
    <Card onPress={() => router.push('/board')} style={styles.half}>
      <CardHeader kicker={t().profile.board} title={t().common.books(finished.length)} />
      <View style={styles.preview}>
        {finished.length ? (
          <View style={styles.fan}>
            {finished.slice(0, 4).map((entry, index) => (
              <View
                key={entry.book.id}
                style={[styles.fanItem, { marginLeft: index ? -18 : 0, transform: [{ rotate: `${(index % 2 ? 4 : -4) * (index + 1) / 2}deg` }] }]}
              >
                <BookCover book={entry.book} width={44} />
              </View>
            ))}
          </View>
        ) : (
          <Text variant="small" color="textSecondary">
            {t().profile.boardEmpty}
          </Text>
        )}
      </View>
    </Card>
  );
}

// This month at a glance: a dot per day in the colour of what was read.
function MiniMonth() {
  const year = Number(TODAY.slice(0, 4));
  const month = Number(TODAY.slice(5, 7)) - 1;
  const days = daysOfMonth(year, month);
  const lead = weekday(days[0].date);
  return (
    <View style={styles.mini}>
      {/* The days of the week over the dots: without them a month that does
          not start on a Monday reads as a grid knocked out of line. */}
      {weekdayInitials.map((initial) => (
        <View key={initial} style={styles.miniCell}>
          <Text variant="caption" color="textMuted">
            {initial}
          </Text>
        </View>
      ))}
      {Array.from({ length: lead }, (_, index) => (
        <View key={`l${index}`} style={styles.miniCell} />
      ))}
      {days.map((day) => {
        const book = mainBook(day);
        return (
          <View key={day.date} style={styles.miniCell}>
            <View
              style={[
                styles.miniDot,
                book
                  ? { backgroundColor: day.finished ? book.spine : withAlpha(book.spine, 0.55) }
                  : day.date > TODAY
                    ? styles.miniFuture
                    : styles.miniEmpty,
                day.finished && styles.miniFinished,
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

const styles = themed(() => ({
  rated: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  ratedItem: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  pair: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  half: {
    flex: 1,
  },
  preview: {
    flex: 1,
    justifyContent: 'flex-end',
    minHeight: 96,
  },
  fan: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingLeft: spacing.xs,
  },
  fanItem: {
    shadowColor: colors.shadow,
    shadowOpacity: 0.15,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  content: {
    gap: spacing.xl,
  },
  topActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginBottom: -spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  unreadDot: {
    position: 'absolute' as const,
    top: 1,
    right: 1,
    width: 9,
    height: 9,
    borderRadius: radii.pill,
    backgroundColor: colors.danger,
    borderWidth: 1.5,
    borderColor: colors.background,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  name: {
    flexShrink: 1,
  },
  counts: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.xs,
  },
  noQuotes: {
    gap: spacing.md,
  },
  wrapped: {
    padding: spacing.xl - 4,
    gap: 4,
    borderRadius: radii.frame,
    backgroundColor: colors.heroAction,
    overflow: 'hidden',
  },
  wrappedSpines: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
    marginBottom: spacing.lg,
    paddingBottom: 4,
    borderBottomWidth: 4,
    borderBottomColor: 'rgba(0,0,0,0.25)',
    alignSelf: 'flex-start',
  },
  dim: {
    opacity: 0.75,
  },
  wrappedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
  },
  wrappedGo: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.heroActionText,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  mini: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 6,
  },
  miniCell: {
    // A touch under a seventh, so seven always fit on a row.
    width: '14.28%',
    alignItems: 'center',
  },
  miniDot: {
    width: 18,
    height: 18,
    borderRadius: 6,
  },
  miniEmpty: {
    backgroundColor: colors.border,
  },
  miniFuture: {
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniFinished: {
    borderWidth: 2,
    borderColor: colors.text,
  },
  monthly: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  monthlyHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  goalMore: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  goalTrack: {
    height: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  goalFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  themes: {
    gap: spacing.sm,
  },
  themeRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
}));
