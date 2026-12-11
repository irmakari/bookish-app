import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

import { Button, Icon, Sheet, showToast, Tabs, Text, useAfterSheet } from '@/components/ui';
import { type Book, type BookStatus, statusLabel } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { readingBooks, useLibrary } from '@/features/library/libraryStore';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, shade, spacing, themed } from '@/theme';
import { t } from '@/i18n';

import { waitForRoom } from './makeRoom';
import { booksOnShelf, unboxBook, useArrangement } from './shelfStore';

// The cardboard box's own browns: a drawing, like the case, the same by day
// and by night.
const CARD = '#C99B62';
const CARD_DARK = '#A77C48';
const CARD_INSIDE = '#7E5C34';
const TAPE = '#E9D6AA';
const LABEL = '#F6EFE2';
const INK = '#6B4A2A';

const BOX_WIDTH = 132;
const BOX_HEIGHT = 92;

const filters: (BookStatus | null)[] = [null, 'reading', 'tbr', 'read', 'dnf'];

// The library's books that are not on the three boards, newest first.
export function useBoxedBooks(): Book[] {
  const entries = useArrangement();
  const library = useLibrary();
  const shown = booksOnShelf(entries);
  const added = (book: Book) => library.entries[book.id]?.addedAt ?? '';
  return readingBooks()
    .filter((book) => !shown.has(book.id))
    .sort((a, b) => added(b).localeCompare(added(a)));
}

// The box under the bookcase, with the books that do not fit on the shelf.
// A tap opens it; while the shelf is being arranged a book can be dragged
// into it.
export function ShelfBox({ editing }: { editing: boolean }) {
  const boxed = useBoxedBooks();
  const [open, setOpen] = useState(false);
  const { after, run } = useAfterSheet();
  const s = t().box;
  // The last book put back on the shelf closes the box, and it stays shut:
  // it must not spring open again the next time a book goes into it.
  if (open && !boxed.length) setOpen(false);
  // An empty box is only worth showing while it can take a book.
  if (!boxed.length && !editing) return null;

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={s.open(boxed.length)}
        // While the shelf is being arranged the box only takes books: the
        // finger that lets one go over it must not open it too.
        disabled={!boxed.length || editing}
        onPress={() => {
          tapFeedback();
          setOpen(true);
        }}
        style={({ pressed }) => [styles.row, editing && styles.rowEditing, pressed && styles.pressed]}
      >
        <CardboardBox books={boxed.slice(0, 6)} />
        <View style={styles.words}>
          <Text variant="bodyStrong">{s.count(boxed.length)}</Text>
          <Text variant="caption" color="textSecondary">
            {editing ? s.dropHint : s.hint}
          </Text>
        </View>
        {boxed.length && !editing ? <Icon name="chevronRight" size={18} color="textSecondary" /> : null}
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} onHidden={run} title={s.title} subtitle={s.books(boxed.length)}>
        <BoxContents
          boxed={boxed}
          onOpenBook={(book) => {
            after(() => router.push({ pathname: '/book/[id]', params: { id: book.id } }));
            setOpen(false);
          }}
          onMakeRoom={(book) => {
            setOpen(false);
            waitForRoom(book.id);
          }}
        />
      </Sheet>
    </>
  );
}

function BoxContents({
  boxed,
  onOpenBook,
  onMakeRoom,
}: {
  boxed: Book[];
  onOpenBook: (book: Book) => void;
  onMakeRoom: (book: Book) => void;
}) {
  const [filter, setFilter] = useState<BookStatus | null>(null);
  const s = t().box;

  const shownHere = boxed.filter((book) => !filter || book.status === filter);
  return (
    <View style={styles.list}>
      <Tabs
        options={filters.map((value) => ({ value, label: value ? statusLabel[value] : t().common.all }))}
        value={filter}
        onChange={setFilter}
      />
      {shownHere.length ? null : (
        <Text variant="small" color="textSecondary">
          {s.empty}
        </Text>
      )}
      {shownHere.map((book) => (
        <View key={book.id} style={styles.bookRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => onOpenBook(book)}
            style={({ pressed }) => [styles.bookOpen, pressed && styles.pressed]}
          >
            <BookCover book={book} width={32} />
            <View style={styles.bookText}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {book.title}
              </Text>
              <Text variant="caption" color="textSecondary" numberOfLines={1}>
                {book.status === 'none' ? book.author : `${statusLabel[book.status]} · ${book.author}`}
              </Text>
            </View>
          </Pressable>
          <Button
            label={s.putOnShelf}
            accessibilityLabel={s.putOnShelfLabel(book.title)}
            variant="secondary"
            size="sm"
            onPress={() => {
              tapFeedback();
              if (unboxBook(book.id)) showToast(s.onShelfNow(book.title));
              // The shelf is full: the reader taps the book on it that
              // makes room.
              else onMakeRoom(book);
            }}
          />
        </View>
      ))}
    </View>
  );
}

// A cardboard box with its flaps open and the tops of the books inside
// showing over its front: the first few of them, in their own colours.
function CardboardBox({ books }: { books: Book[] }) {
  const tops = books.map((book, index) => {
    const width = 11 + ((index * 5) % 6);
    const x = 26 + index * 15;
    const y = 14 + ((index * 7) % 10);
    return { book, width, x, y };
  });
  return (
    <Svg width={BOX_WIDTH} height={BOX_HEIGHT} viewBox={`0 0 ${BOX_WIDTH} ${BOX_HEIGHT}`}>
      {/* Its shadow on the floor. */}
      <Ellipse cx={BOX_WIDTH / 2} cy={BOX_HEIGHT - 4} rx={58} ry={4} fill="#000000" opacity={0.12} />
      {/* The far flap, folded back, and the dark inside of the box. */}
      <Path d="M18 36 L24 18 L108 18 L114 36 Z" fill={CARD_DARK} />
      <Rect x={18} y={30} width={96} height={10} fill={CARD_INSIDE} />
      {tops.map(({ book, width, x, y }) => (
        <Rect key={book.id} x={x} y={y} width={width} height={40 - y} rx={1.5} fill={book.spine} stroke={shade(book.spine, -0.3)} strokeWidth={0.6} />
      ))}
      {/* The side flaps, open outwards. */}
      <Path d="M18 38 L4 26 L8 22 L20 32 Z" fill={CARD} stroke={CARD_DARK} strokeWidth={0.8} strokeLinejoin="round" />
      <Path d="M114 38 L128 26 L124 22 L112 32 Z" fill={CARD} stroke={CARD_DARK} strokeWidth={0.8} strokeLinejoin="round" />
      {/* The front, with its tape and a paper label. */}
      <Rect x={14} y={36} width={104} height={48} rx={3} fill={CARD} stroke={CARD_DARK} strokeWidth={1} />
      <Rect x={15} y={76} width={102} height={7} rx={2} fill="#000000" opacity={0.08} />
      <Path d="M14 40 H118" stroke={CARD_DARK} strokeWidth={0.8} opacity={0.6} />
      <Rect x={60} y={36} width={12} height={20} fill={TAPE} opacity={0.9} />
      <Path d="M60 56 L63 54 L66 56 L69 54 L72 56" stroke={TAPE} strokeWidth={1} fill="none" />
      <Rect x={26} y={52} width={30} height={20} rx={2} fill={LABEL} transform="rotate(-3 41 62)" />
      <Path d="M30 59 H51 M30 64 H47 M30 69 H43" stroke={INK} strokeWidth={1.2} strokeLinecap="round" opacity={0.6} transform="rotate(-3 41 62)" />
      <Path d="M86 62 l5 -6 l5 6 M91 56 V70 M98 62 l5 -6 l5 6 M103 56 V70" stroke={INK} strokeWidth={1.2} fill="none" strokeLinecap="round" opacity={0.45} />
    </Svg>
  );
}

const styles = themed(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: -spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radii.control,
  },
  rowEditing: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.accent,
  },
  pressed: {
    opacity: 0.7,
  },
  words: {
    flex: 1,
    gap: 2,
  },
  list: {
    gap: spacing.md,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bookOpen: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bookText: {
    flex: 1,
    gap: 2,
  },
}));
