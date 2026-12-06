import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon, type IconName, Text } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import type { LibraryVisibility } from '@/features/profile/profileStore';
import { colors, spacing, themed } from '@/theme';

import type { ListColor, ReadingList } from './listStore';
import { localized, t } from '@/i18n';

export const LIST_COVER = 92;

// Light, see-through glass in the app's own tints, so the feet of the
// covers show through the lip.
export const glass: Record<ListColor, { face: string; edge: string }> = {
  oak: { face: 'rgba(214, 190, 150, 0.42)', edge: 'rgba(150, 122, 82, 0.4)' },
  forest: { face: 'rgba(150, 190, 160, 0.4)', edge: 'rgba(70, 110, 85, 0.35)' },
  brass: { face: 'rgba(235, 200, 120, 0.42)', edge: 'rgba(170, 125, 45, 0.4)' },
  ink: { face: 'rgba(160, 178, 205, 0.4)', edge: 'rgba(80, 95, 120, 0.35)' },
};

export const visibilityIcon: Record<LibraryVisibility, IconName> = { public: 'sparkle', friends: 'friends', private: 'lock' };
export const visibilityLabel: Record<LibraryVisibility, string> = localized((strings) => strings.lists.visibility);

export function listBooks(list: ReadingList): Book[] {
  return list.items.map((item) => bookById(item.bookId)).filter((book): book is Book => !!book);
}

// The glass ledge the covers lean on, with a brass screw at each end.
// Covers go in `children`, sitting in a row whose feet the glass covers.
export function Ledge({ color, children }: { color: ListColor; children: React.ReactNode }) {
  const tone = glass[color];
  return (
    <View>
      {children}
      <View pointerEvents="none" style={[styles.ledge, { backgroundColor: tone.face, borderColor: tone.edge }]}>
        <View style={[styles.screw, styles.screwLeft]} />
        <View style={[styles.screw, styles.screwRight]} />
      </View>
    </View>
  );
}

// One list as a ledge of covers that scrolls sideways, under its name,
// who can see it and how many books it holds. Tapping the name opens it;
// tapping a cover opens the book.
export function ListLedge({ list, showVisibility = true }: { list: ReadingList; showVisibility?: boolean }) {
  const books = listBooks(list);
  const open = () => router.push({ pathname: '/list/[id]', params: { id: list.id } });
  return (
    <View style={styles.list}>
      <Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => [styles.head, pressed && styles.pressed]}>
        <Text variant="heading" numberOfLines={1}>
          {list.title}
        </Text>
        <View style={styles.meta}>
          {showVisibility ? <Icon name={visibilityIcon[list.visibility]} size={14} color="textMuted" /> : null}
          <Text variant="caption" color="textMuted">
            {showVisibility ? `${visibilityLabel[list.visibility]} · ` : ''}
            {t().common.books(books.length)}
          </Text>
          <Icon name="chevronRight" size={16} color="textMuted" />
        </View>
      </Pressable>

      <Ledge color={list.color}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.covers}>
          {books.length ? (
            books.map((book) => (
              <Pressable
                key={book.id}
                accessibilityRole="button"
                accessibilityLabel={book.title}
                onPress={() => router.push({ pathname: '/book/[id]', params: { id: book.id } })}
                style={styles.cover}
              >
                <BookCover book={book} width={LIST_COVER} />
              </Pressable>
            ))
          ) : (
            <Pressable accessibilityRole="button" onPress={open} style={styles.empty}>
              <Text variant="small" color="textMuted">
                {t().lists.noBooks}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      </Ledge>
    </View>
  );
}

const styles = themed(() => ({
  list: {
    gap: spacing.sm,
  },
  head: {
    gap: 2,
  },
  pressed: {
    opacity: 0.7,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  covers: {
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: 8,
    paddingRight: spacing.lg,
  },
  cover: {
    shadowColor: colors.shadow,
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 2, height: 4 },
  },
  empty: {
    width: LIST_COVER,
    height: LIST_COVER * 1.5,
    borderRadius: 4,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.sm,
  },
  ledge: {
    position: 'absolute',
    left: -14,
    right: -14,
    bottom: 0,
    // About the bottom fifth of the covers sits behind it.
    height: 40,
    borderRadius: 6,
    borderWidth: 1,
    // The top edge catches the light a little, as glass does.
    borderTopColor: 'rgba(255, 255, 255, 0.6)',
    shadowColor: colors.shadow,
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
  },
  screw: {
    position: 'absolute',
    top: 15,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#D9B56A',
    borderWidth: 1,
    borderColor: '#8A6526',
  },
  // In the bit of glass past the covers, so a screw never sits on one.
  screwLeft: {
    left: 3,
  },
  screwRight: {
    right: 3,
  },
}));
