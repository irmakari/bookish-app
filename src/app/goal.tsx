import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BackButton, Button, Card, EmptyState, PageHeader, Screen, Section, Text } from '@/components/ui';
import { type Finish, monthNames, monthStats, TODAY, YEAR, yearInBooks } from '@/data/readingLog';
import { BookCover } from '@/features/book/BookCover';
import { dayLabel } from '@/features/library/DayPicker';
import { useLibrary } from '@/features/library/libraryStore';
import { useProfile } from '@/features/profile/profileStore';
import { daysBetween } from '@/lib/dates';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';

// The year's goal, opened from the profile: how far the reader has got,
// where their pace takes them, and every book they finished this year with
// the day they finished it.
export default function GoalScreen() {
  useToday();
  useLibrary();
  const profile = useProfile();
  const goal = profile.goal;
  const year = yearInBooks();
  // Oldest first, so each book knows its place in the year ("3. kitap").
  const finished = [...year.finished].sort((a, b) => a.date.localeCompare(b.date));
  const count = finished.length;
  const share = Math.min(1, count / goal);

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={`${YEAR} hedefin`} title={`${count} / ${goal} kitap`} />

      <Card style={styles.card}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${share * 100}%` }]} />
        </View>
        <Text variant="small" color="textSecondary">
          {paceLine(finished, goal)}
        </Text>
        <MonthShelf finished={finished} />
        {profile.monthlyGoal ? <MonthlyLine goal={profile.monthlyGoal} /> : null}
        <Button variant="quiet" size="sm" label="Hedefi değiştir" onPress={() => router.push('/settings')} />
      </Card>

      {count ? (
        <Section title="Bitirdiklerin" note={`${count} kitap`}>
          {byMonth(finished).map(({ month, books }) => (
            <View key={month} style={styles.month}>
              <Text variant="eyebrow" color="textSecondary">
                {monthNames[month]}
              </Text>
              {books.map(({ finish, place }) => (
                <Pressable
                  key={`${finish.book.id}-${finish.date}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${finish.book.title}, ${dayLabel(finish.date)} günü bitirdin, yılın ${place}. kitabı`}
                  onPress={() => router.push({ pathname: '/book/[id]', params: { id: finish.book.id } })}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <BookCover book={finish.book} width={40} />
                  <View style={styles.rowText}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {finish.book.title}
                    </Text>
                    <Text variant="caption" color="textSecondary" numberOfLines={1}>
                      {finish.book.author}
                    </Text>
                    <Text variant="caption" color="textSecondary">
                      {dayLabel(finish.date)} günü bitirdin
                    </Text>
                  </View>
                  <View style={[styles.place, place === goal && styles.placeGoal]}>
                    <Text variant="caption" color={place === goal ? 'textOnAccent' : 'textSecondary'}>
                      {place}.
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          ))}
        </Section>
      ) : (
        <EmptyState
          title="Bu yıl henüz kitap bitirmedin"
          body="Bir kitabı okudum diye işaretlediğinde bitirdiğin günle birlikte burada sıralanır."
        />
      )}
    </Screen>
  );
}

// Where the reader stands, and where their pace leads, without hurrying them.
function paceLine(finished: Finish[], goal: number): string {
  const count = finished.length;
  if (count >= goal) {
    const reached = finished[goal - 1];
    return count > goal
      ? `Hedefini ${dayLabel(reached.date)} günü tamamladın. O günden beri ${count - goal} kitap daha: armağan.`
      : `Hedefini ${dayLabel(reached.date)} günü tamamladın. Bundan sonrası armağan.`;
  }
  const start = `${YEAR}-01-01`;
  const end = `${YEAR}-12-31`;
  const daysInYear = daysBetween(start, end) + 1;
  const daysSoFar = Math.min(daysInYear, daysBetween(start, TODAY) + 1);
  const daysLeft = daysInYear - daysSoFar;
  const left = `${goal - count} kitap kaldı${daysLeft > 0 ? `, yılın bitmesine ${daysLeft} gün var` : ''}.`;
  // A pace means something only after a few books.
  if (count < 3) return count ? `${left} Acele yok.` : `Yıl bitmeden ${goal} kitap. Bitirdiklerin burada sıralanır.`;

  // Books a day so far, carried forward.
  const rate = count / daysSoFar;
  const reachDay = Math.ceil(goal / rate);
  if (reachDay <= daysInYear) {
    const date = new Date(Date.UTC(YEAR, 0, reachDay)).toISOString().slice(0, 10);
    return `${left} Bu hızla hedefine ${dayLabel(date)} civarında ulaşırsın.`;
  }
  return `${left} Bu hızla yıl sonunda ${Math.floor(rate * daysInYear)} kitap olur; acele yok.`;
}

// Finished books by month, newest month first, each book with its place
// in the year.
function byMonth(finished: Finish[]) {
  const months = new Map<number, { finish: Finish; place: number }[]>();
  finished.forEach((finish, index) => {
    const month = Number(finish.date.slice(5, 7)) - 1;
    const list = months.get(month) ?? [];
    list.push({ finish, place: index + 1 });
    months.set(month, list);
  });
  return [...months.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([month, books]) => ({ month, books: books.reverse() }));
}

// Twelve little shelves, one a month, with a spine for each book finished.
function MonthShelf({ finished }: { finished: Finish[] }) {
  const now = Number(TODAY.slice(5, 7)) - 1;
  const months = monthNames.map((_, month) => finished.filter((finish) => Number(finish.date.slice(5, 7)) - 1 === month));
  const tallest = Math.max(3, ...months.map((books) => books.length));
  return (
    <View style={styles.shelf} accessibilityLabel={`Aylara göre: ${months.map((b, m) => `${monthNames[m]} ${b.length}`).join(', ')}`}>
      {months.map((books, month) => (
        <View key={month} style={[styles.shelfColumn, month > now && styles.future]}>
          <View style={[styles.shelfStack, { height: tallest * 10 }]}>
            {books.map((finish) => (
              <View key={`${finish.book.id}-${finish.date}`} style={[styles.spine, { backgroundColor: finish.book.spine }]} />
            ))}
          </View>
          <View style={[styles.plank, month === now && styles.plankNow]} />
          <Text variant="caption" color={month === now ? 'text' : 'textMuted'}>
            {monthNames[month].slice(0, 1)}
          </Text>
        </View>
      ))}
    </View>
  );
}

// This month's goal, under the year's.
function MonthlyLine({ goal }: { goal: number }) {
  const month = Number(TODAY.slice(5, 7)) - 1;
  const finished = monthStats(YEAR, month).finished.length;
  return (
    <Text variant="small" color="textSecondary">
      {monthNames[month]} hedefi: {finished} / {goal} kitap
      {finished >= goal ? ' · tamam' : ` · ${goal - finished} kitap daha`}
    </Text>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  card: {
    gap: spacing.md,
  },
  track: {
    height: 10,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  shelf: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.sm,
  },
  shelfColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  future: {
    opacity: 0.4,
  },
  shelfStack: {
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 2,
  },
  spine: {
    width: 16,
    height: 8,
    borderRadius: 2,
  },
  plank: {
    alignSelf: 'stretch',
    marginHorizontal: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: colors.border,
  },
  plankNow: {
    backgroundColor: colors.accent,
  },
  month: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  pressed: {
    opacity: 0.7,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  place: {
    minWidth: 32,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    alignItems: 'center',
  },
  placeGoal: {
    backgroundColor: colors.accent,
  },
}));
