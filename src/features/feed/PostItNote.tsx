import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, Text as RNText, View, type ViewStyle } from 'react-native';

import Animated, { Easing, withDelay, withTiming } from 'react-native-reanimated';

import { Avatar, Text } from '@/components/ui';
import type { Friend } from '@/data/feed';
import { tapFeedback } from '@/lib/haptics';
import { colors, fonts, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Everything is drawn for a note this wide and scaled to the size asked for.
const BASE = 200;

const INK = '#3B2A20';

// A square sticky note with its bottom-right corner curling up. No tape:
// a post-it holds by itself. `children` is what is written on it; `ground`
// is the colour of whatever it is stuck on, seen where the corner lifts.
export function PostItPaper({
  colour,
  size,
  tilt = -2,
  ground = colors.background,
  style,
  children,
}: {
  colour: string;
  size: number;
  tilt?: number;
  ground?: string;
  style?: ViewStyle;
  children: ReactNode;
}) {
  const s = size / BASE;
  const curl = Math.round(22 * s);
  return (
    <View
      style={[
        styles.paper,
        {
          width: size,
          minHeight: size,
          padding: 16 * s,
          paddingBottom: 22 * s,
          backgroundColor: colour,
          shadowRadius: 8 * s,
          shadowOffset: { width: 2 * s, height: 6 * s },
          transform: [{ rotate: `${tilt}deg` }],
        },
        style,
      ]}
    >
      {children}
      {/* The corner: what is underneath shows where it lifted, and its underside folds over. */}
      <View style={[styles.corner, { width: curl, height: curl }]} pointerEvents="none">
        <View style={[styles.triangle, { right: 0, bottom: 0, borderBottomWidth: curl, borderBottomColor: ground, borderLeftWidth: curl }]} />
        <View style={[styles.triangle, styles.fold, { left: 0, top: 0, borderTopWidth: curl, borderRightWidth: curl }]} />
      </View>
    </View>
  );
}

export type Note = { id: string; text: string; color: string; friend?: Friend; sign: string };

// A post-it with its words and who left it. Longer notes are written
// smaller, so a small note still holds all of it.
export function PostItNote({
  note,
  size = BASE,
  tilt,
  ground,
  corner,
}: {
  note: Note;
  size?: number;
  tilt?: number;
  ground?: string;
  // A word in the top corner, as the count in a pile.
  corner?: string;
}) {
  const s = size / BASE;
  // Writing shrinks less than the paper, so a small note stays readable.
  const w = Math.max(s, 0.75);
  const long = Math.min(1, Math.max(0, (note.text.length - 30) / 90));
  const fontSize = (22 - long * 6) * w;
  return (
    <PostItPaper colour={note.color} size={size} tilt={tilt} ground={ground}>
      {corner ? <RNText style={[styles.corner, styles.count, { fontSize: Math.max(9, 11 * s), top: 6 * s, right: 8 * s }]}>{corner}</RNText> : null}
      <RNText style={[styles.text, { fontSize, lineHeight: fontSize * 1.18, paddingRight: corner ? 22 * s : 0 }]}>
        {note.text}
      </RNText>
      <View style={[styles.sign, { gap: 6 * s, marginTop: 10 * s, marginRight: 16 * s }]}>
        <RNText style={[styles.signText, { fontSize: 17 * w }]} numberOfLines={1}>
          {note.sign}
        </RNText>
        {note.friend ? <Avatar uri={note.friend.avatarUri} name={note.friend.name} size={Math.max(14, Math.round(22 * s))} /> : null}
      </View>
    </PostItPaper>
  );
}

// Tilts for the notes underneath, so the edges of the pile show.
const UNDER = [5, -6, 3];

const PEEL = { duration: 280, easing: Easing.in(Easing.quad) };
const SETTLE = { duration: 260, easing: Easing.out(Easing.cubic) };

// The note on top leaves upwards, turning as it goes: to the right, and
// the next time to the left.
function peelTowards(side: 1 | -1) {
  return () => {
    'worklet';
    return {
      initialValues: { opacity: 1, transform: [{ translateX: 0 }, { translateY: 0 }, { rotate: '0deg' }] },
      animations: {
        // Solid while it lifts away, fading only once mostly clear of the pile.
        opacity: withDelay(PEEL.duration * 0.45, withTiming(0, { ...PEEL, duration: PEEL.duration * 0.55 })),
        transform: [
          { translateX: withTiming(120 * side, PEEL) },
          { translateY: withTiming(-36, PEEL) },
          { rotate: withTiming(`${16 * side}deg`, PEEL) },
        ],
      },
    };
  };
}
const peelRight = peelTowards(1);
const peelLeft = peelTowards(-1);

// The next one comes up from its slant in the pile, a touch smaller.
function settle() {
  'worklet';
  return {
    initialValues: { transform: [{ scale: 0.96 }, { rotate: `${UNDER[0] + 2}deg` }] },
    animations: { transform: [{ scale: withTiming(1, SETTLE) }, { rotate: withTiming('0deg', SETTLE) }] },
  };
}

// Several post-its in a pile, the newest on top, starting from `start`. A
// tap puts the top one at the bottom and shows the next. `onDark` for a
// pile shown over a dimmed screen. With `onRemove`, the note on top can be
// taken off.
export function PostItDeck({
  notes,
  start = 0,
  size = BASE,
  ground,
  onDark = false,
  onRemove,
}: {
  notes: Note[];
  start?: number;
  size?: number;
  ground?: string;
  onDark?: boolean;
  onRemove?: (note: Note) => void;
}) {
  const [first, setFirst] = useState(start);
  // The note just read, drawn over the pile as it is peeled away, then gone.
  const [leaving, setLeaving] = useState<{ note: Note; turn: number } | null>(null);
  // How many have been peeled off, so each goes the other way from the last.
  const [turns, setTurns] = useState(0);
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(null), PEEL.duration + 40);
    return () => clearTimeout(timer);
  }, [leaving]);
  if (!notes.length) return null;
  const count = notes.length;
  const at = (offset: number) => notes[(first + offset) % count];
  const top = at(0);
  const under = Array.from({ length: Math.min(count - 1, UNDER.length) }, (_, index) => at(index + 1));
  const cycles = count > 1;

  return (
    <View style={styles.deck}>
      <Pressable
        accessibilityRole={cycles ? 'button' : undefined}
        accessibilityLabel={`${top.text} ${top.sign}`}
        accessibilityHint={cycles ? t().postitPage.nextNote : undefined}
        disabled={!cycles}
        onPress={() => {
          tapFeedback();
          setLeaving({ note: top, turn: turns + 1 });
          setTurns(turns + 1);
          setFirst((first + 1) % count);
        }}
        style={{ width: size, minHeight: size }}
      >
        {under
          .map((note, index) => (
            <View key={note.id} style={[styles.under, { width: size, height: size, backgroundColor: note.color, transform: [{ rotate: `${UNDER[index]}deg` }] }]} />
          ))
          .reverse()}
        {/* The one read is peeled off and set aside; the next one up
            straightens as it comes to the top. */}
        <Animated.View key={top.id} entering={leaving ? settle : undefined}>
          <PostItNote note={top} size={size} ground={ground} />
        </Animated.View>
        {leaving ? (
          <Animated.View key={`leaving-${leaving.turn}`} entering={leaving.turn % 2 ? peelRight : peelLeft} style={styles.leaving} pointerEvents="none">
            <PostItNote note={leaving.note} size={size} ground={ground} />
          </Animated.View>
        ) : null}
      </Pressable>
      {cycles ? (
        <Text variant="caption" color="textMuted" align="center" style={onDark && styles.onDark}>
          {t().postitPage.deck((first % count) + 1, count)}
        </Text>
      ) : null}
      {onRemove ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => onRemove(top)} style={styles.remove}>
          <Text variant="label" color="textMuted" align="center" style={onDark && styles.onDark}>
            {t().postitPage.remove}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  remove: {
    alignSelf: 'center',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  paper: {
    alignSelf: 'center',
    justifyContent: 'space-between',
    shadowColor: '#2A1F1A',
    shadowOpacity: 0.18,
  },
  corner: {
    position: 'absolute',
    right: 0,
    bottom: 0,
  },
  triangle: {
    position: 'absolute',
    width: 0,
    height: 0,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  // The underside of the corner, folded back over the note.
  fold: {
    borderTopColor: 'rgba(59,42,32,0.16)',
  },
  count: {
    bottom: undefined,
    fontFamily: fonts.sansStrong,
    color: INK,
    opacity: 0.5,
  },
  text: {
    fontFamily: fonts.hand,
    color: INK,
  },
  sign: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  signText: {
    flexShrink: 1,
    fontFamily: fonts.handStrong,
    color: '#5B3A29',
  },
  deck: {
    alignSelf: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  onDark: {
    color: '#D9CFC3',
  },
  leaving: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  under: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
}));
