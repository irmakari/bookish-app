import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Avatar, Button, Icon, IconButton, Screen, Text } from '@/components/ui';
import { daysOfMonth, mainBook, monthNames, TODAY, weekday, YEAR, yearInBooks } from '@/data/readingLog';
import { bookById } from '@/data/books';
import { useFeedState } from '@/features/feed/feedStore';
import { useLibrary } from '@/features/library/libraryStore';
import { useProfile } from '@/features/profile/profileStore';
import { StatTile } from '@/features/year/StatTile';
import { WeekCandles } from '@/features/year/WeekCandles';
import { colors, radii, spacing, themed, withAlpha } from '@/theme';

export default function ProfileScreen() {
  const profile = useProfile();
  const social = useFeedState();
  const library = useLibrary();
  const year = yearInBooks();
  const GOAL = profile.goal;
  const done = Math.min(1, year.finished.length / GOAL);
  const quotes = Object.entries(library.entries)
    .flatMap(([bookId, entry]) => entry.quotes.map((quote) => ({ ...quote, bookId })))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.topActions}>
        <IconButton icon="edit" label="Profili düzenle" onPress={() => router.push('/settings/profile')} />
        <IconButton icon="more" label="Ayarlar" onPress={() => router.push('/settings')} />
      </View>
      <View style={styles.header}>
        <Avatar uri={profile.avatarUri} name={profile.name} size={72} />
        <View style={styles.headerText}>
          <Text variant="title">{profile.name}</Text>
          <Text variant="small" color="textSecondary">
            @{profile.handle}
            {profile.city ? ` · ${profile.city}` : ''}
          </Text>
          <View style={styles.counts}>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/people', params: { tab: 'followers' } })}>
              <Text variant="label">
                {social.followers.length} <Text variant="label" color="textSecondary">takipçi</Text>
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/people', params: { tab: 'following' } })}>
              <Text variant="label">
                {social.following.length} <Text variant="label" color="textSecondary">takip</Text>
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
      {profile.bio ? <Text color="textSecondary">{profile.bio}</Text> : null}

      <View style={styles.stats}>
        <StatTile value={String(year.finished.length)} label={`${YEAR}'da bitirdiğin`} />
        <StatTile value={year.pages.toLocaleString('tr-TR')} label="sayfa" />
      </View>

      <WeekCandles />

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/wrapped')}
        style={({ pressed }) => [styles.wrapped, pressed && styles.pressed]}
      >
        <View style={styles.wrappedSpines}>
          {year.palette.map((book, index) => (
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
          Yılın özeti hazır
        </Text>
        <Text variant="bookTitle" color="heroActionText">
          {YEAR} Wrapped
        </Text>
        <View style={styles.wrappedRow}>
          <Text variant="small" color="heroActionText" style={styles.dim}>
            {year.finished.length ? `${year.finished.length} kitap, ${year.hours} saat, bir yıl` : 'İlk kitabını bitirince dolmaya başlar'}
          </Text>
          <View style={styles.wrappedGo}>
            <Icon name="chevronRight" size={18} color="heroAction" strokeWidth={2} />
          </View>
        </View>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/calendar')}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      >
        <View style={styles.cardHead}>
          <View>
            <Text variant="eyebrow" color="textSecondary">
              Okuma takvimi
            </Text>
            <Text variant="heading">{monthNames[Number(TODAY.slice(5, 7)) - 1]}</Text>
          </View>
          <Icon name="chevronRight" size={18} color="textMuted" />
        </View>
        <MiniMonth />
      </Pressable>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View>
            <Text variant="eyebrow" color="textSecondary">
              {YEAR} hedefin
            </Text>
            <Text variant="heading">
              {year.finished.length} / {GOAL} kitap
            </Text>
          </View>
          <Text variant="subheading" color="textSecondary">
            %{Math.round(done * 100)}
          </Text>
        </View>
        <View style={styles.goalTrack}>
          <View style={[styles.goalFill, { width: `${done * 100}%` }]} />
        </View>
        <Text variant="small" color="textSecondary">
          Yıl bitmeden {Math.max(0, GOAL - year.finished.length)} kitap daha. Acele yok.
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View>
            <Text variant="eyebrow" color="textSecondary">
              Son alıntıların
            </Text>
            <Text variant="heading">Altını çizdiklerin</Text>
          </View>
        </View>
        {quotes.length === 0 ? (
          <View style={styles.noQuotes}>
            <Text variant="small" color="textSecondary">
              Henüz alıntı eklemedin. Okurken altını çizdiğin satırlar burada birikir.
            </Text>
            <Button variant="secondary" label="Alıntı ekle" onPress={() => router.push('/add/quote')} />
          </View>
        ) : (
          quotes.map((quote) => {
            const book = bookById(quote.bookId);
            if (!book) return null;
            return (
              <Pressable
                key={quote.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/quote-card', params: { bookId: book.id, quoteId: quote.id } })}
                style={[styles.quote, { borderLeftColor: book.spine }]}
              >
                <Text variant="quote" style={styles.quoteText} numberOfLines={3}>
                  “{quote.text}”
                </Text>
                <Text variant="caption" color="textSecondary">
                  {book.title}
                  {quote.page ? ` · s. ${quote.page}` : ''}
                </Text>
              </Pressable>
            );
          })
        )}
      </View>
    </Screen>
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
  counts: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginTop: spacing.xs,
  },
  noQuotes: {
    gap: spacing.md,
  },
  quote: {
    gap: 4,
    paddingLeft: spacing.md,
    borderLeftWidth: 3,
  },
  quoteText: {
    fontSize: 16,
    lineHeight: 23,
  },
  stats: {
    flexDirection: 'row',
    gap: spacing.sm,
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
  card: {
    padding: spacing.xl - 4,
    gap: spacing.md,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mini: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 6,
  },
  miniCell: {
    width: `${100 / 7}%`,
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
