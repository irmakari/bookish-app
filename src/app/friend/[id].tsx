import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text as RNText, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';

import { Avatar, BackButton, Button, Icon, Screen, showToast as showSimpleToast, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { friends } from '@/data/feed';
import { friendShelves } from '@/data/friendShelves';
import { BookCover } from '@/features/book/BookCover';
import { leavePostIt, postitColors, usePostIts } from '@/features/feed/postitStore';
import { toggleFollow, useProfile } from '@/features/profile/profileStore';
import { Bookcase } from '@/features/shelf/Bookcase';
import { successFeedback } from '@/lib/haptics';
import { genitive } from '@/lib/turkish';
import { colors, fonts, radii, spacing, themed, withAlpha } from '@/theme';

export default function FriendShelfScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const friend = friends[id];
  const shelf = friendShelves[id];
  const left = usePostIts(id);
  const profile = useProfile();
  const following = profile.following.includes(id);
  const [placing, setPlacing] = useState(false);
  const [target, setTarget] = useState<Book | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  if (!friend || !shelf) {
    return (
      <Screen>
        <BackButton />
        <Text>Bu raf bulunamadı.</Text>
      </Screen>
    );
  }

  const notes = Object.fromEntries(left.map((note) => [note.bookId, note.color]));

  return (
    <View style={styles.root}>
      <Screen scroll contentStyle={styles.content}>
        <BackButton />
        <View style={styles.header}>
          <Avatar name={friend.name} size={64} />
          <View style={styles.headerText}>
            <Text variant="eyebrow" color="textSecondary">
              Raf ziyareti
            </Text>
            <Text variant="title">{genitive(friend.name)} rafı</Text>
            <Text variant="small" color="textSecondary">
              @{friend.handle} · {shelf.books} kitap · {shelf.followers} takipçi
            </Text>
          </View>
        </View>
        <Text color="textSecondary">{shelf.bio}</Text>
        <Button
          variant={following ? 'secondary' : 'primary'}
          label={following ? 'Takiptesin' : 'Takip et'}
          onPress={() => {
            toggleFollow(friend.id);
            showSimpleToast(following ? `${friend.name} takipten çıkarıldı` : `${friend.name} takip ediliyor`);
          }}
        />

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: placing }}
          onPress={() => setPlacing(!placing)}
          style={({ pressed }) => [styles.mode, placing && styles.modeOn, pressed && styles.pressed]}
        >
          <View style={[styles.modeNote, { transform: [{ rotate: placing ? '-8deg' : '-3deg' }] }]} />
          <View style={styles.modeText}>
            <Text variant="bodyStrong" color={placing ? 'textOnAccent' : 'text'}>
              {placing ? 'Bir kitap seç' : 'Post-it bırak'}
            </Text>
            <Text variant="small" color={placing ? 'textOnAccent' : 'textSecondary'} style={placing && styles.dim}>
              {placing ? 'Notunu yapıştırmak istediğin kitaba dokun' : 'Bir kitabına not yapıştır: “bunu sen de sev”'}
            </Text>
          </View>
          {placing ? <Icon name="close" size={18} color="textOnAccent" /> : null}
        </Pressable>

        <Bookcase
          entries={shelf.entries}
          lit
          borrowed
          notes={notes}
          onBookPress={placing ? setTarget : undefined}
        />

        {left.length ? (
          <View style={styles.leftList}>
            <Text variant="subheading">Bıraktığın notlar</Text>
            {left.map((note) => (
              <View key={note.bookId} style={[styles.leftNote, { backgroundColor: note.color }]}>
                <RNText style={styles.leftText}>{note.text}</RNText>
              </View>
            ))}
          </View>
        ) : null}
      </Screen>

      {target ? (
        <Composer
          book={target}
          friendName={friend.name}
          onCancel={() => setTarget(null)}
          onLeave={(text, color) => {
            leavePostIt({ friendId: friend.id, bookId: target.id, text, color });
            successFeedback();
            setTarget(null);
            setPlacing(false);
            setToast(`Notun ${target.title} kitabının sırtına yapıştı`);
            setTimeout(() => setToast(null), 2600);
          }}
        />
      ) : null}

      {toast ? (
        <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.toast} pointerEvents="none">
          <Text variant="label" color="textOnAccent" align="center">
            {toast}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

// A sticky note to write on, rising from the bottom over the shelf.
function Composer({
  book,
  friendName,
  onCancel,
  onLeave,
}: {
  book: Book;
  friendName: string;
  onCancel: () => void;
  onLeave: (text: string, color: string) => void;
}) {
  const [text, setText] = useState('');
  const [color, setColor] = useState(postitColors[0]);
  const input = useRef<TextInput>(null);

  // Focus once the sheet has risen; focusing mid-slide is dropped on web.
  useEffect(() => {
    const timer = setTimeout(() => input.current?.focus(), 380);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={styles.overlay}>
      <Animated.View entering={FadeIn} exiting={FadeOut} style={styles.scrim}>
        <Pressable accessibilityLabel="Vazgeç" style={styles.fill} onPress={onCancel} />
      </Animated.View>
      <Animated.View entering={SlideInDown.springify().damping(18)} exiting={SlideOutDown} style={styles.sheet}>
        <View style={styles.sheetHead}>
          <BookCover book={book} width={40} />
          <View style={styles.sheetTitle}>
            <Text variant="eyebrow" color="textSecondary">
              {genitive(friendName)} rafına
            </Text>
            <Text variant="bookTitleSmall" numberOfLines={1}>
              {book.title}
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
        <Button variant="quiet" label="Vazgeç" onPress={onCancel} />
      </Animated.View>
    </View>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: -spacing.md,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  mode: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  modeOn: {
    backgroundColor: colors.accent,
  },
  modeNote: {
    width: 36,
    height: 36,
    backgroundColor: '#F7DC7C',
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 1, height: 2 },
  },
  modeText: {
    flex: 1,
    gap: 2,
  },
  dim: {
    opacity: 0.8,
  },
  pressed: {
    opacity: 0.85,
  },
  leftList: {
    gap: spacing.md,
  },
  leftNote: {
    padding: spacing.lg,
    borderRadius: 2,
    transform: [{ rotate: '-1deg' }],
  },
  leftText: {
    fontFamily: fonts.hand,
    fontSize: 20,
    lineHeight: 24,
    color: '#3B2A20',
  },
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
    gap: spacing.lg,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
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
    height: 200,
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
  toast: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    bottom: spacing.xxxl,
    padding: spacing.lg,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
}));
