import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Book } from '@/data/books';

import { BigCover } from './BigCover';
import { type Note, PostItNote } from '@/features/feed/PostItNote';

import { FirstJournalPage, moreCorner, PEEK_LIFTS, PEEK_TILTS, peekingSize, peekOf, peekSlots, shutSlot, TitlePage } from './OpenBookSpread';
import { t } from '@/i18n';

type BookFlipProps = {
  book: Book;
  pageWidth: number;
  pageHeight: number;
  // Where the book is heading: shut with its cover up, or open again.
  shut: boolean;
  // Lie shut from the first frame instead of shutting in front of the reader.
  startShut?: boolean;
  ownerName?: string;
  ownerId?: string;
  ownerHandle?: string;
  // The cover was tapped while the book lay shut.
  onOpen: () => void;
  // The book has finished opening and lies flat again.
  onOpened: () => void;
  // How wide the shut cover is drawn, once known.
  onCoverWidth?: (width: number) => void;
  // Post-its peeking out over the top of the pages, and of the cover once shut.
  notes?: Note[];
};

// The open book being shut where it lies, and opened again. The left leaf
// lifts on the spine and comes down over the right page, front cover up;
// the shut book then sits in the middle of the page. Starts open, so it
// can take over from the open spread without anything jumping.
export function BookFlip({ book, pageWidth, pageHeight, shut, startShut = false, ownerName, ownerId, ownerHandle, onOpen, onOpened, onCoverWidth, notes = [] }: BookFlipProps) {
  // 0 lies open, 1 is shut.
  const progress = useSharedValue(startShut ? 1 : 0);
  const coverWidth = useSharedValue(Math.round(pageHeight / 1.5));

  useEffect(() => {
    progress.value = withTiming(shut ? 1 : 0, { duration: 620, easing: Easing.inOut(Easing.cubic) }, (finished) => {
      if (finished && !shut) scheduleOnRN(onOpened);
    });
  }, [shut, progress, onOpened]);

  // The shut book is one cover wide, so it slides over to sit in the middle.
  const scene = useAnimatedStyle(() => ({
    transform: [{ translateX: (-progress.value * coverWidth.value) / 2 }],
  }));
  // First half: the title page stands up on the spine.
  const leaf = useAnimatedStyle(() => ({
    opacity: progress.value < 0.5 ? 1 : 0,
    transform: [{ perspective: 1400 }, { rotateY: `${interpolate(progress.value, [0, 0.5], [0, 90], 'clamp')}deg` }],
  }));
  // Second half: its other side, the front cover, comes down on the right.
  const cover = useAnimatedStyle(() => ({
    opacity: progress.value < 0.5 ? 0 : 1,
    transform: [{ perspective: 1400 }, { rotateY: `${interpolate(progress.value, [0.5, 1], [-90, 0], 'clamp')}deg` }],
  }));
  // The page underneath goes as the cover lands, in case the cover is narrower.
  const page = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.75, 1], [1, 0], 'clamp'),
  }));
  const fold = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.4], [1, 0], 'clamp'),
  }));
  // On the web a shadow is drawn around a view's box, not around what is in
  // it, so there the open spread and the cover each bring their own: the
  // spread's goes as the leaf lifts, the cover's comes as it lands.
  const spreadShadow = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.12], [1, 0], 'clamp'),
  }));
  const coverShadow = useAnimatedStyle(() => ({
    shadowOpacity: interpolate(progress.value, [0.5, 1], [0, 0.22], 'clamp'),
  }));

  return (
    <Animated.View style={[styles.scene, !web && styles.shadow, { width: pageWidth * 2, height: pageHeight }, scene]}>
      {web ? <Animated.View style={[StyleSheet.absoluteFill, styles.shadow, spreadShadow]} pointerEvents="none" /> : null}
      {/* Behind everything, so only the part over the top edge shows. */}
      {peekSlots(notes.length, pageWidth)
        .map((open, index) => (
          <PeekingNote
            key={notes[index].id}
            note={notes[index]}
            index={index}
            count={notes.length}
            open={open}
            pageWidth={pageWidth}
            progress={progress}
            coverWidth={coverWidth}
          />
        ))
        .reverse()}
      <Animated.View style={[styles.page, { left: pageWidth }, page]} pointerEvents="none">
        <FirstJournalPage book={book} width={pageWidth} />
      </Animated.View>
      <Animated.View style={[styles.fold, { left: pageWidth - 6 }, fold]} pointerEvents="none" />
      <Animated.View style={[styles.leaf, leaf]} pointerEvents="none">
        <TitlePage book={book} width={pageWidth} ownerName={ownerName} ownerId={ownerId} ownerHandle={ownerHandle} />
      </Animated.View>
      <Animated.View
        style={[styles.cover, web && styles.shadow, web && coverShadow, { left: pageWidth }, cover]}
        pointerEvents={shut ? 'auto' : 'none'}
        onLayout={(event) => {
          coverWidth.set(event.nativeEvent.layout.width);
          onCoverWidth?.(event.nativeEvent.layout.width);
        }}
      >
        <Pressable accessibilityRole="button" accessibilityLabel={t().book.openBook} onPress={onOpen}>
          <BigCover key={`${book.id}-${book.coverUri}`} book={book} height={pageHeight} />
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

// A post-it peeking over the top: it stays where it is on the page as the
// cover comes down over it, then moves along to its place on the cover's top.
function PeekingNote({
  note,
  index,
  count,
  open,
  pageWidth,
  progress,
  coverWidth,
}: {
  note: Note;
  index: number;
  count: number;
  open: number;
  pageWidth: number;
  progress: SharedValue<number>;
  coverWidth: SharedValue<number>;
}) {
  const place = useAnimatedStyle(() => ({
    left: interpolate(progress.value, [0.5, 1], [open, shutSlot(index, count, pageWidth, coverWidth.value)], 'clamp'),
  }));
  return (
    <Animated.View style={[styles.sticker, { top: -peekOf(pageWidth) + PEEK_LIFTS[index] }, place]} pointerEvents="none">
      <PostItNote note={note} size={peekingSize(pageWidth)} tilt={PEEK_TILTS[index]} corner={moreCorner(count, index)} />
    </Animated.View>
  );
}

const web = Platform.OS === 'web';

const styles = StyleSheet.create({
  sticker: {
    position: 'absolute',
  },
  scene: {
    alignSelf: 'center',
  },
  shadow: {
    shadowColor: '#1F2422',
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 10 },
  },
  page: {
    position: 'absolute',
    top: 0,
  },
  leaf: {
    position: 'absolute',
    top: 0,
    left: 0,
    transformOrigin: 'right center',
  },
  cover: {
    position: 'absolute',
    top: 0,
    transformOrigin: 'left center',
  },
  fold: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 12,
    backgroundColor: 'rgba(0,0,0,0.07)',
  },
});
