import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, IconButton, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { postitColors } from '@/features/feed/feedStore';
import { useKeyboardVisible } from '@/lib/keyboard';
import { genitive } from '@/lib/turkish';
import { colors, fonts, radii, spacing, themed, withAlpha } from '@/theme';

// A sticky note to write on, rising from the bottom over the screen. Fills
// its parent, so it goes last in a full-screen view.
export function PostItComposer({
  book,
  friendName,
  initial,
  onCancel,
  onLeave,
}: {
  book: Book;
  friendName: string;
  initial?: { text: string; color: string };
  onCancel: () => void;
  onLeave: (text: string, color: string) => void;
}) {
  const [text, setText] = useState(initial?.text ?? '');
  const [color, setColor] = useState(initial?.color ?? postitColors[0]);
  const input = useRef<TextInput>(null);
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardVisible();

  // On the phone the keyboard comes up with the sheet, in one movement
  // rather than the sheet rising and then jumping again. The web drops a
  // focus made mid-slide, so there it waits for the sheet.
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), Platform.OS === 'web' ? 380 : 0);
    return () => clearTimeout(timer);
  }, []);

  // The note rides up on the keyboard, so what is written and the button
  // to stick it stay in sight.
  return (
    <KeyboardAvoidingView
      // Never up under the clock and the notch, however tall the keyboard.
      style={[styles.overlay, { paddingTop: insets.top + spacing.sm }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.scrim}>
        <Pressable accessibilityLabel="Vazgeç" style={styles.fill} onPress={onCancel} />
      </Animated.View>
      <Animated.View
        entering={SlideInDown.springify().damping(18)}
        exiting={SlideOutDown}
        style={[styles.sheet, { paddingBottom: keyboard ? spacing.md : Math.max(insets.bottom, spacing.lg) + spacing.sm }]}
      >
        <View style={styles.sheetHead}>
          <BookCover book={book} width={36} />
          <View style={styles.sheetTitle}>
            <Text variant="eyebrow" color="textSecondary">
              {genitive(friendName)} rafına
            </Text>
            <Text variant="bookTitleSmall" numberOfLines={1}>
              {book.title}
            </Text>
          </View>
          <IconButton plain icon="close" label="Vazgeç" onPress={onCancel} />
        </View>

        {/* Shorter while typing, so the whole sheet fits above the keyboard. */}
        <View style={[styles.note, { backgroundColor: color, height: keyboard ? 150 : 200 }]}>
          <View style={styles.tape} />
          <TextInput
            ref={input}
            value={text}
            onChangeText={setText}
            placeholder="Bunu sen de seveceksin çünkü…"
            placeholderTextColor={withAlpha('#3B2A20', 0.45)}
            multiline
            maxLength={120}
            style={styles.noteInput}
          />
        </View>

        <View style={styles.swatches}>
          {postitColors.map((option) => (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityLabel="Not rengi"
              accessibilityState={{ selected: color === option }}
              onPress={() => setColor(option)}
              style={[styles.swatch, { backgroundColor: option }, color === option && styles.swatchOn]}
            />
          ))}
        </View>

        <Button label="Yapıştır" disabled={!text.trim()} onPress={() => onLeave(text.trim(), color)} />
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = themed(() => ({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(20,14,10,0.45)',
  },
  fill: {
    flex: 1,
  },
  sheet: {
    flexShrink: 1,
    gap: spacing.lg,
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.screen,
    borderTopLeftRadius: radii.frame,
    borderTopRightRadius: radii.frame,
    backgroundColor: colors.background,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  sheetTitle: {
    flex: 1,
    gap: 2,
  },
  note: {
    alignSelf: 'center',
    width: 230,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    transform: [{ rotate: '-2deg' }],
    shadowColor: '#2A1F1A',
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 2, height: 8 },
  },
  tape: {
    position: 'absolute',
    top: -9,
    left: 85,
    width: 60,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.55)',
    transform: [{ rotate: '3deg' }],
  },
  noteInput: {
    flex: 1,
    fontFamily: fonts.hand,
    fontSize: 24,
    lineHeight: 28,
    color: '#3B2A20',
    textAlignVertical: 'top',
    outlineWidth: 0,
  },
  swatches: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.md,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
  },
  swatchOn: {
    borderWidth: 3,
    borderColor: colors.text,
  },
}));
