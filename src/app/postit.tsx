import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';

import { Button, confirm, EmptyState, Screen, showToast, Text, TopBar } from '@/components/ui';
import { bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { isFriend, leavePostIt, person, postitColors, postitsLeftFor, removePostIt, useFeedState } from '@/features/feed/feedStore';
import { PostItPaper } from '@/features/feed/PostItNote';
import { hasBlockedWord } from '@/lib/contentFilter';
import { successFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { colors, fonts, spacing, themed, withAlpha } from '@/theme';
import { t } from '@/i18n';

const MAX = 120;

// A sticky note for a friend's copy of a book, written on a page of its
// own and stuck on with one button. Back leaves it unwritten.
export default function PostItScreen() {
  const { to, bookId } = useLocalSearchParams<{ to: string; bookId: string }>();
  const social = useFeedState();
  const friend = person(to);
  const book = bookById(bookId);
  // The note already left on this book, to change rather than add another.
  const mine = postitsLeftFor(to, social).find((note) => note.bookId === bookId);

  const [text, setText] = useState(mine?.text ?? '');
  const [color, setColor] = useState(mine?.color ?? postitColors[0]);
  const input = useRef<TextInput>(null);

  const changed = text.trim() !== (mine?.text ?? '') || color !== (mine?.color ?? postitColors[0]);
  const allowLeave = useConfirmLeave(changed && !!text.trim(), {
    title: t().postitPage.leaveTitle,
    message: t().postitPage.leaveBody,
    confirmLabel: t().manual.leave,
  });

  // Ready to write as soon as the page is up; the web drops a focus made
  // while the page is still sliding in.
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), Platform.OS === 'web' ? 380 : 250);
    return () => clearTimeout(timer);
  }, []);

  if (!friend || !book) {
    return (
      <Screen>
        <TopBar />
        <EmptyState title={t().postitPage.noShelf} action={{ label: t().session.goBack, onPress: () => goBack() }} />
      </Screen>
    );
  }

  // A post-it goes only to a friend, and a changed one is checked the same
  // way, so there is nothing to write here for someone who is not one.
  if (!isFriend(friend.id, social)) {
    return (
      <Screen>
        <TopBar />
        <EmptyState
          title={t().postitPage.friendsOnly}
          body={t().postitPage.friendsOnlyBody(friend.name)}
          action={{ label: t().session.goBack, onPress: () => goBack() }}
        />
      </Screen>
    );
  }

  const stick = () => {
    const note = text.trim();
    if (!note) return;
    if (hasBlockedWord(note)) return showToast(t().common.notAllowed);
    leavePostIt({ to: friend.id, bookId: book.id, text: note, color });
    successFeedback();
    showToast(t().postitPage.stuck(friend.name));
    allowLeave();
    goBack();
  };

  const remove = async () => {
    if (!mine) return;
    const s = t().postitPage;
    if (!(await confirm(s.removeTitle, s.removeBody, s.remove))) return;
    removePostIt(mine.id);
    showToast(s.removed);
    allowLeave();
    goBack();
  };

  return (
    <Screen scroll contentStyle={styles.content} edges={['top', 'bottom']}>
      <TopBar title={mine ? t().postitPage.change : t().postitPage.leave} subtitle={t().postitPage.onShelf(friend.name)} />

      <View style={styles.book}>
        <BookCover book={book} width={44} />
        <View style={styles.bookText}>
          <Text variant="bookTitleSmall" numberOfLines={2}>
            {book.title}
          </Text>
          <Text variant="small" color="textSecondary" numberOfLines={1}>
            {book.author}
          </Text>
        </View>
      </View>

      <PostItPaper colour={color} size={280} style={styles.note}>
        <TextInput
          ref={input}
          value={text}
          onChangeText={setText}
          placeholder={t().postitPage.placeholder}
          placeholderTextColor={withAlpha('#3B2A20', 0.45)}
          multiline
          maxLength={MAX}
          accessibilityLabel={t().postitPage.note}
          style={styles.noteInput}
        />
        <Text variant="caption" style={styles.count}>
          {text.length} / {MAX}
        </Text>
      </PostItPaper>

      <View style={styles.swatches}>
        {postitColors.map((option, index) => (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={t().postitPage.colour(index + 1)}
            accessibilityState={{ selected: color === option }}
            onPress={() => setColor(option)}
            style={[styles.swatch, { backgroundColor: option, transform: [{ rotate: `${index % 2 ? 4 : -4}deg` }] }, color === option && styles.swatchOn]}
          />
        ))}
      </View>

      <Text variant="small" color="textSecondary" align="center">
        {t().postitPage.onlyYouTwo(friend.name)}
      </Text>

      <Button label={mine ? t().postitPage.update : t().postitPage.stick} disabled={!text.trim()} onPress={stick} />
      {mine ? <Button variant="quiet" label={t().postitPage.remove} onPress={remove} /> : null}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  book: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  bookText: {
    flex: 1,
    gap: 2,
  },
  note: {
    marginTop: spacing.sm,
  },
  noteInput: {
    flex: 1,
    fontFamily: fonts.hand,
    fontSize: 26,
    lineHeight: 30,
    color: '#3B2A20',
    textAlignVertical: 'top',
    outlineWidth: 0,
  },
  count: {
    alignSelf: 'flex-end',
    marginRight: 18,
    color: withAlpha('#3B2A20', 0.5),
  },
  swatches: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
  },
  // Each colour a little pad of post-its.
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 2,
    shadowColor: '#2A1F1A',
    shadowOpacity: 0.15,
    shadowRadius: 2,
    shadowOffset: { width: 1, height: 2 },
  },
  swatchOn: {
    borderWidth: 2,
    borderColor: colors.text,
  },
}));
