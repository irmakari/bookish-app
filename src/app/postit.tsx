import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';

import { Button, EmptyState, Screen, showToast, Text, TopBar } from '@/components/ui';
import { bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { leavePostIt, person, postitColors, postitsLeftFor, useFeedState } from '@/features/feed/feedStore';
import { successFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { genitive } from '@/lib/turkish';
import { colors, fonts, radii, spacing, themed, withAlpha } from '@/theme';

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
    title: 'Not yapıştırılmadı',
    message: 'Çıkarsan yazdığın not kaybolur.',
    confirmLabel: 'Çık',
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
        <EmptyState title="Bu raf bulunamadı" action={{ label: 'Geri dön', onPress: () => goBack() }} />
      </Screen>
    );
  }

  const stick = () => {
    const note = text.trim();
    if (!note) return;
    leavePostIt({ to: friend.id, bookId: book.id, text: note, color });
    successFeedback();
    showToast(`Notun ${genitive(friend.name)} rafına yapıştı`);
    allowLeave();
    goBack();
  };

  return (
    <Screen scroll contentStyle={styles.content} edges={['top', 'bottom']}>
      <TopBar title={mine ? 'Notu değiştir' : 'Post-it bırak'} subtitle={`${genitive(friend.name)} rafına`} />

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

      <View style={[styles.note, { backgroundColor: color }]}>
        <View style={styles.tape} />
        <TextInput
          ref={input}
          value={text}
          onChangeText={setText}
          placeholder="Bunu sen de seveceksin çünkü…"
          placeholderTextColor={withAlpha('#3B2A20', 0.45)}
          multiline
          maxLength={MAX}
          accessibilityLabel="Not"
          style={styles.noteInput}
        />
        <Text variant="caption" style={styles.count}>
          {text.length} / {MAX}
        </Text>
      </View>

      <View style={styles.swatches}>
        {postitColors.map((option, index) => (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={`Not rengi ${index + 1}`}
            accessibilityState={{ selected: color === option }}
            onPress={() => setColor(option)}
            style={[styles.swatch, { backgroundColor: option }, color === option && styles.swatchOn]}
          />
        ))}
      </View>

      <Text variant="small" color="textSecondary" align="center">
        Not, {genitive(friend.name)} bu kitabının üstünde durur; yalnızca ikiniz görürsünüz.
      </Text>

      <Button label={mine ? 'Notu güncelle' : 'Yapıştır'} disabled={!text.trim()} onPress={stick} />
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
    alignSelf: 'center',
    width: 280,
    height: 260,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    marginTop: spacing.sm,
    transform: [{ rotate: '-2deg' }],
    shadowColor: '#2A1F1A',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 2, height: 8 },
  },
  tape: {
    position: 'absolute',
    top: -9,
    left: 110,
    width: 60,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.55)',
    transform: [{ rotate: '3deg' }],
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
    color: withAlpha('#3B2A20', 0.5),
  },
  swatches: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
  },
  swatchOn: {
    borderWidth: 3,
    borderColor: colors.text,
  },
}));
