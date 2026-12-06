import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { Avatar, Button, Icon, Section, Sheet, showToast, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { forYou } from '@/data/discover';
import { useClubs } from '@/features/club/clubStore';
import { friendsReading, useFeedState } from '@/features/feed/feedStore';
import { FinishDateChoice } from '@/features/library/DayPicker';
import { type Entry, setStatus } from '@/features/library/libraryStore';
import { addToWishlist, isWished, removeFromWishlist, useWishlist } from '@/features/wishlist/wishlistStore';
import { successFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

import { BigCover } from './BigCover';
import { t } from '@/i18n';

// A book the reader does not have yet, met for the first time: its cover,
// what it is about, who they know that is reading it, and the ways to put it
// on the shelf. Once it is theirs the page shows their own open copy instead.
export function BookPreview({ book, onAdded }: { book: Book; onAdded: (status: Entry['status']) => void }) {
  const screen = useWindowDimensions();
  const social = useFeedState();
  const clubs = useClubs();
  const readers = friendsReading(book.id, social);
  const club = clubs.clubs.find((item) => item.current?.bookId === book.id);
  const wished = isWished(book.id, useWishlist());
  // Why Keşfet put it forward, when that is how the reader got here.
  const reason = forYou().find((pick) => pick.book.id === book.id)?.reason;
  const coverHeight = Math.min(264, Math.round(screen.width * 0.63));
  const facts = [book.pages ? t().common.pages(book.pages) : '', book.year ? String(book.year) : '', book.publisher]
    .filter(Boolean)
    .join(' · ');

  // Marking it read asks first when it was finished.
  const [askingDate, setAskingDate] = useState(false);

  const add = (status: Entry['status'], finishedAt?: string | null) => {
    successFeedback();
    setStatus(book.id, status, finishedAt === undefined ? {} : { finishedAt });
    // On the shelf now, so no longer only wished for.
    removeFromWishlist(book.id);
    onAdded(status);
  };

  const toggleWish = () => {
    successFeedback();
    if (wished) {
      removeFromWishlist(book.id);
      showToast(t().book.wishRemoved);
    } else {
      addToWishlist(book);
      showToast(t().book.wishAdded);
    }
  };

  return (
    <View style={styles.root}>
      <View style={styles.cover}>
        <BigCover key={`${book.id}-${book.coverUri}`} book={book} height={coverHeight} />
      </View>

      <View style={styles.heading}>
        <Text variant="bookTitle" align="center" accessibilityRole="header">
          {book.title}
        </Text>
        {book.author ? (
          <Text color="textSecondary" align="center">
            {book.author}
          </Text>
        ) : null}
        {facts ? (
          <Text variant="small" color="textMuted" align="center">
            {facts}
          </Text>
        ) : null}
        {reason ? (
          <Text variant="hand" color="textSecondary" align="center" style={styles.reason}>
            {reason}
          </Text>
        ) : null}
      </View>

      {readers.length || club ? (
        <View style={styles.social}>
          {readers.length ? (
            <View style={styles.socialLine}>
              <View style={styles.faces}>
                {readers.slice(0, 3).map((friend, index) => (
                  <View key={friend.id} style={[styles.face, index > 0 && styles.faceOverlap]}>
                    <Avatar uri={friend.avatarUri} name={friend.name} size={22} />
                  </View>
                ))}
              </View>
              <Text variant="small" color="textSecondary" style={styles.socialText}>
                {readers.length === 1
                  ? t().book.oneReading(readers[0].name)
                  : t().book.manyReading(readers[0].name, readers.length - 1)}
              </Text>
            </View>
          ) : null}
          {club ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/club/[id]', params: { id: club.id } })}
              style={styles.socialLine}
            >
              <View style={[styles.clubDot, { backgroundColor: club.color }]} />
              <Text variant="small" color="textSecondary" style={styles.socialText}>
                {t().book.clubReading(club.name)}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {/* Most books met here are for later, so that is the main button. */}
      <View style={styles.actions}>
        <Button label={t().status.tbr} onPress={() => add('tbr')} />
        <View style={styles.actionRow}>
          <Button variant="secondary" label={t().status.reading} onPress={() => add('reading')} style={styles.flex} />
          <Button variant="secondary" label={t().status.read} onPress={() => setAskingDate(true)} style={styles.flex} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: wished }}
          onPress={toggleWish}
          hitSlop={spacing.sm}
          style={({ pressed }) => [styles.wish, pressed && styles.pressed]}
        >
          <Icon name="heart" size={18} color={wished ? 'danger' : 'textSecondary'} filled={wished} />
          <Text variant="label" color={wished ? 'danger' : 'textSecondary'}>
            {wished ? t().book.onWishlist : t().book.addToWishlist}
          </Text>
        </Pressable>
      </View>

      <Sheet visible={askingDate} onClose={() => setAskingDate(false)} title={t().book.whenFinished} subtitle={book.title}>
        <FinishDateChoice
          onPick={(date) => {
            setAskingDate(false);
            add('read', date);
          }}
        />
      </Sheet>
    </View>
  );
}

// What the book is about, a few lines at first.
export function BookAbout({ book }: { book: Book }) {
  const [open, setOpen] = useState(false);
  if (!book.description) return null;
  const long = book.description.length > 260;

  return (
    <Section title={t().book.about} style={styles.about}>
      <Text color="textSecondary" numberOfLines={open || !long ? undefined : 5}>
        {book.description}
      </Text>
      {long ? (
        <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} hitSlop={spacing.sm}>
          <Text variant="label" color="accent">
            {open ? t().book.showLess : t().book.readMore}
          </Text>
        </Pressable>
      ) : null}
    </Section>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.xl,
  },
  cover: {
    alignSelf: 'center',
    marginTop: spacing.md,
    shadowColor: colors.shadow,
    shadowOpacity: 0.25,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 12 },
  },
  heading: {
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  social: {
    alignSelf: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  socialLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  socialText: {
    flexShrink: 1,
  },
  faces: {
    flexDirection: 'row',
  },
  face: {
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  faceOverlap: {
    marginLeft: -8,
  },
  clubDot: {
    width: 10,
    height: 10,
    marginHorizontal: 8,
    borderRadius: radii.pill,
  },
  actions: {
    gap: spacing.sm,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  reason: {
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  wish: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  pressed: {
    opacity: 0.6,
  },
  about: {
    gap: spacing.sm,
  },
}));
