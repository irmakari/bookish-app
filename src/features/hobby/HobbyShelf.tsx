import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Button, Icon, Section, Sheet, Text, useAfterSheet } from '@/components/ui';
import type { Book } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { useEntry } from '@/features/library/libraryStore';
import { StatusSheet } from '@/features/library/StatusSheet';
import { tapFeedback } from '@/lib/haptics';
import { useToday } from '@/lib/today';
import { colors, spacing, themed } from '@/theme';
import { t } from '@/i18n';

import { puzzleTotals, solvedByDay } from './hobby';
import { PuzzleCounter } from './PuzzleCounter';
import { usePuzzleDays } from './puzzleStore';

const COVER = 72;

// The hobby shelf, under the bookcase: puzzle books standing face out, only
// their covers on the board. Tapping one opens its card, where the count
// is. Plan: docs/hobi-rafi.md.
export function HobbyShelf({ books }: { books: Book[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<Book | null>(null);
  const { after, run } = useAfterSheet();
  const shown = books.find((book) => book.id === open) ?? null;
  const s = t().hobby;
  // Its own numbers, apart from reading's.
  const today = useToday();
  const days = usePuzzleDays();
  const totals = puzzleTotals(
    solvedByDay(
      days,
      books.map((book) => book.id),
    ),
    today,
  );

  return (
    <Section
      title={s.shelf}
      note={totals.streak > 0 ? s.streak(totals.streak) : undefined}
      subtitle={totals.month > 0 ? s.totals(totals.week, totals.month) : undefined}
    >
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {books.map((book) => (
            <Pressable
              key={book.id}
              accessibilityRole="button"
              accessibilityLabel={s.open(book.title)}
              onPress={() => {
                tapFeedback();
                setOpen(book.id);
              }}
              style={({ pressed }) => [styles.standing, pressed && styles.pressed]}
            >
              <BookCover book={book} width={COVER} />
              {book.status === 'read' ? (
                <View style={styles.stamp}>
                  <Icon name="check" size={12} color="textOnAccent" />
                </View>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.board} />
      </View>

      <Sheet visible={!!shown} onClose={() => setOpen(null)} onHidden={run}>
        {shown ? (
          <PuzzleCard
            book={shown}
            onEdit={() => {
              after(() => setEditing(shown));
              setOpen(null);
            }}
          />
        ) : null}
      </Sheet>
      <StatusSheet book={editing} onClose={() => setEditing(null)} />
    </Section>
  );
}

// A puzzle book's card, from the shelf: the counter, and a way to its
// details.
function PuzzleCard({ book, onEdit }: { book: Book; onEdit: () => void }) {
  const entry = useEntry(book.id);
  const s = t().hobby;
  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <BookCover book={book} width={56} />
        <View style={styles.headText}>
          <Text variant="bookTitleSmall" numberOfLines={2}>
            {book.title}
          </Text>
          {entry?.puzzleKind ? (
            <Text variant="caption" color="textSecondary">
              {s.kinds[entry.puzzleKind]}
            </Text>
          ) : null}
        </View>
      </View>
      <PuzzleCounter book={book} />
      <Button label={s.edit} variant="quiet" size="sm" icon="edit" onPress={onEdit} />
    </View>
  );
}

const styles = themed(() => ({
  row: {
    gap: spacing.lg,
    paddingHorizontal: spacing.md,
    alignItems: 'flex-end',
  },
  standing: {
    // A shadow on the board under each cover.
    shadowColor: '#000000',
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 2 },
  },
  pressed: {
    opacity: 0.7,
  },
  stamp: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.background,
  },
  board: {
    height: 12,
    borderRadius: 2,
    backgroundColor: colors.caseShelf,
    borderTopWidth: 2,
    borderTopColor: colors.caseFrameLight,
    borderBottomWidth: 2,
    borderBottomColor: colors.caseFrameDark,
  },
  card: {
    gap: spacing.lg,
    paddingBottom: spacing.md,
  },
  head: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  headText: {
    flex: 1,
    gap: 2,
  },
}));
