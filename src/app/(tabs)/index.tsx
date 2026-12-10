import { router } from 'expo-router';
import { SwipePages } from '@/components/navigation/SwipePages';
import { useRef, useState } from 'react';
import type { ScrollView as GestureScrollView } from 'react-native-gesture-handler';
import { Pressable, View } from 'react-native';

import { EmptyState, Icon, IconButton, ListRow, PageHeader, Screen, Section, Tabs, Text } from '@/components/ui';
import { type BookStatus, progress, statusLabel } from '@/data/books';
import { readingCandle } from '@/data/readingLog';
import { LegacyNotesCard } from '@/features/library/LegacyNotesCard';
import { myBooks, useLibrary } from '@/features/library/libraryStore';
import { HobbyShelf } from '@/features/hobby/HobbyShelf';
import { BookCover } from '@/features/book/BookCover';
import { postitColoursByBook, useFeedState } from '@/features/feed/feedStore';
import { Bookcase } from '@/features/shelf/Bookcase';
import { DecorTray } from '@/features/shelf/DecorTray';
import { PlannerCover } from '@/features/planner/PlannerViews';
import { usePlanners } from '@/features/planner/plannerStore';
import { arrangeShelf, removeEntry, useArrangement } from '@/features/shelf/shelfStore';
import { useDustyCount } from '@/features/shelf/dustStore';
import { PaintingNudge } from '@/features/year/PaintingNudge';
import { useToday } from '@/lib/today';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

const filters: (BookStatus | null)[] = [null, 'reading', 'tbr', 'read', 'dnf'];

export default function ShelfScreen() {
  // Drawn again when the day turns over.
  useToday();
  const [filter, setFilter] = useState<BookStatus | null>(null);
  const [lit, setLit] = useState(true);
  const [editing, setEditing] = useState(false);
  const scrollRef = useRef<GestureScrollView>(null);
  const entries = useArrangement();
  const library = useLibrary();
  // Friends' post-its on these books show as tabs on their spines.
  const social = useFeedState();
  // Puzzle books stand on the hobby shelf under the bookcase and count
  // for nothing read.
  const all = myBooks();
  const books = all.filter((book) => !book.hobby);
  const puzzles = all.filter((book) => book.hobby);
  const dusty = useDustyCount(books);
  const reading = books
    .filter((book) => book.status === 'reading')
    .sort((a, b) => a.idleDays - b.idleDays);
  const current = reading[0];
  const planners = usePlanners();
  const s = t().shelf;

  return (
    // A sideways swipe goes straight on to Akış: the status tabs here are
    // filters over the one bookcase, not pages of their own.
    <SwipePages tab="index" enabled={!editing}>
      <Screen scroll scrollRef={scrollRef} contentStyle={styles.content}>
        <PageHeader
          eyebrow={s.eyebrow}
          title={s.title}
          subtitle={s.subtitle(books.length, reading.length)}
          actions={
            <>
              {books.length > 0 && !editing ? (
                <IconButton plain icon="expand" label={s.exhibit} onPress={() => router.push('/exhibit')} />
              ) : null}
              <IconButton
                plain
                icon="lamp"
                filled={lit}
                label={lit ? s.lightsOff : s.lightsOn}
                onPress={() => setLit(!lit)}
              />
              <IconButton
                plain
                icon={editing ? 'check' : 'edit'}
                label={editing ? s.finishEditing : s.edit}
                onPress={() => {
                  setEditing(!editing);
                  setFilter(null);
                }}
              />
            </>
          }
        />

        {editing ? null : <LegacyNotesCard />}

        {!current && !editing && books.length > 0 ? (
          <ListRow
            bare
            leading={<Icon name="bookmark" size={20} color="textSecondary" />}
            title={s.notReadingTitle}
            subtitle={s.notReadingBody}
            onPress={() => setFilter('tbr')}
          />
        ) : null}

        {books.length === 0 && library.loaded && !editing ? (
          <EmptyState
            title={s.emptyTitle}
            body={s.emptyBody}
            action={{ label: t().tabs.addBook, onPress: () => router.navigate('/add') }}
          />
        ) : null}

        {editing ? (
          <View style={styles.editHint}>
            <Text variant="small" color="textSecondary">
              {s.editHint}
            </Text>
          </View>
        ) : null}

        {editing ? null : (
          <Tabs
            options={filters.map((value) => ({ value, label: value ? statusLabel[value] : t().common.all }))}
            value={filter}
            onChange={setFilter}
          />
        )}

        <Bookcase
          entries={entries}
          notes={postitColoursByBook(social)}
          filter={filter}
          lit={lit}
          editing={editing}
          onArrange={arrangeShelf}
          onRemove={removeEntry}
          scrollRef={scrollRef}
          candle={readingCandle()}
        />

        {puzzles.length && !editing ? <HobbyShelf books={puzzles} /> : null}

        {/* What is being read, under the shelf: slim rows, the ribbon on the
            spine already marks them on the shelf itself. */}
        {reading.length && !editing ? (
          <Section title={s.readingNow} style={styles.readingList}>
            {reading.map((book) => {
              const pct = Math.round(progress(book) * 100);
              return (
                <Pressable
                  key={book.id}
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })}
                  style={({ pressed }) => [styles.readingRow, pressed && styles.nudgePressed]}
                >
                  <BookCover book={book} width={40} />
                  <View style={styles.readingText}>
                    <Text variant="bodyStrong" numberOfLines={1}>
                      {book.title}
                    </Text>
                    <View style={styles.progressTrack}>
                      <View style={[styles.progressFill, { width: `${pct}%` }]} />
                    </View>
                    <Text variant="caption" color="textSecondary">
                      {s.progress(book.page ?? 0, book.pages, pct)}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={s.continueReading(book.title)}
                    hitSlop={8}
                    onPress={() => router.push({ pathname: '/session/[id]', params: { id: book.id } })}
                    style={({ pressed }) => [styles.continue, pressed && styles.nudgePressed]}
                  >
                    <Text variant="label" color="textOnAccent">
                      {s.continue}
                    </Text>
                  </Pressable>
                </Pressable>
              );
            })}
          </Section>
        ) : null}

        {/* Planners sit beside the books but are not read: their own row. */}
        {planners.length && !editing ? (
          <Section title={t().planner.mine}>
            <View style={styles.planners}>
              {planners.map((planner) => (
                <Pressable
                  key={planner.id}
                  accessibilityRole="button"
                  accessibilityLabel={t().planner.open(planner.title)}
                  onPress={() => router.push({ pathname: '/planner/[id]', params: { id: planner.id } })}
                  style={({ pressed }) => [styles.planner, pressed && styles.plannerPressed]}
                >
                  <PlannerCover planner={planner} width={76} />
                  <Text variant="caption" color="textSecondary" numberOfLines={2} style={styles.plannerTitle}>
                    {planner.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          </Section>
        ) : null}

        {editing ? null : <PaintingNudge />}

        {editing ? <DecorTray /> : null}

        {dusty > 0 && !editing ? (
          <ListRow
            bare
            leading={<Icon name="book" size={20} color="textSecondary" />}
            title={s.dustTitle}
            subtitle={s.dustBody(dusty)}
            onPress={() => setFilter('tbr')}
          />
        ) : null}
      </Screen>
    </SwipePages>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  progressTrack: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  editHint: {
    padding: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
    marginBottom: -spacing.sm,
  },
  readingList: {
    // The rows bring their own vertical padding.
    gap: 0,
  },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  readingText: {
    flex: 1,
    gap: 4,
  },
  continue: {
    height: 34,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    justifyContent: 'center',
  },
  nudgePressed: {
    backgroundColor: colors.surfacePressed,
  },
  planners: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.lg,
  },
  planner: {
    width: 76,
    gap: spacing.xs,
  },
  plannerPressed: {
    opacity: 0.7,
  },
  plannerTitle: {
    width: 76,
  },
}));
