import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
// Gesture handler's own scroll view, so holding and dragging a book can take
// over from scrolling, as on the shelf tab.
import { ScrollView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon, type IconName, Text } from '@/components/ui';
import { monthNames, readingCandle, TODAY } from '@/data/readingLog';
import { readingBooks } from '@/features/library/libraryStore';
import { useProfile } from '@/features/profile/profileStore';
import { postitColoursByBook, useFeedState } from '@/features/feed/feedStore';
import { shareCard } from '@/features/share/shareImage';
import { Bookcase } from '@/features/shelf/Bookcase';
import { DecorTray } from '@/features/shelf/DecorTray';
import { arrangeShelf, removeEntry, useArrangement } from '@/features/shelf/shelfStore';
import { t } from '@/i18n';
import { tapFeedback } from '@/lib/haptics';
import { colors, fonts, radii, spacing } from '@/theme';

// The exhibition: the reader's own shelf, big, on a dim wall under a
// spotlight. It is the same shelf as on the shelf tab, only larger: books
// open, hold one to move it, and the pencil brings the ornament tray. The
// wall keeps its own colours whatever the theme, like a room does, and the
// share button sends the wall alone, without the buttons or the tray.

const WALL = '#1E1814';
const WALL_DARK = '#0E0B09';
const SPOT = '#F3D9A4';
const INK = '#F4EBDD';
const INK_SOFT = 'rgba(244, 235, 221, 0.6)';
const BRASS = '#B8924E';
// The row of buttons over the wall, and the room left for it.
const BAR = 40;

export default function ExhibitScreen() {
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const entries = useArrangement();
  const social = useFeedState();
  const profile = useProfile();
  const [lit, setLit] = useState(true);
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const card = useRef<View>(null);

  const books = readingBooks();
  const title = profile.name ? t().art.nameLibrary(profile.name) : t().art.myLibrary;
  const when = `${monthNames[Number(TODAY.slice(5, 7)) - 1]} ${TODAY.slice(0, 4)}`;
  const top = insets.top + spacing.sm;

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      await shareCard(card, { title, fileName: t().art.libraryFile, natural: true });
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* The whole wall is the picture: at least a screen tall, so the
            light falls the same on screen and in what is shared. While
            arranging, it shrinks to the shelf so the tray comes right
            under it. */}
        <View ref={card} collapsable={false} style={[styles.card, !editing && { minHeight: screen.height }]}>
          <Wall lit={lit} />
          <View style={[styles.cardInner, { paddingTop: top + BAR + spacing.xl, paddingBottom: insets.bottom + spacing.xxl }]}>
            <Bookcase
              entries={entries}
              notes={postitColoursByBook(social)}
              lit={lit}
              editing={editing}
              onArrange={arrangeShelf}
              onRemove={removeEntry}
              scrollRef={scrollRef}
              candle={readingCandle()}
            />
            <View style={styles.plaque}>
              <Text style={styles.plaqueTitle}>{title}</Text>
              <View style={styles.rule} />
              <Text style={styles.plaqueLine}>
                {t().common.books(books.length)} · {when}
              </Text>
            </View>
          </View>
        </View>

        {editing ? (
          <View style={[styles.tray, { paddingBottom: insets.bottom + spacing.xl }]}>
            <Text variant="small" color="textSecondary">
              {t().art.arrangeHint}
            </Text>
            <DecorTray />
          </View>
        ) : null}
      </ScrollView>

      <View pointerEvents="box-none" style={[styles.bar, { top }]}>
        {/* Opened from a link there is nothing to go back to: go to the shelf. */}
        <Control
          icon="close"
          label={t().art.closeExhibit}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <View style={styles.barGroup}>
          <Control
            icon="lamp"
            filled={lit}
            label={lit ? t().art.lightsOff : t().art.lightsOn}
            onPress={() => {
              tapFeedback();
              setLit(!lit);
            }}
          />
          <Control
            icon={editing ? 'check' : 'edit'}
            label={editing ? t().art.doneArranging : t().art.arrange}
            onPress={() => {
              setEditing(!editing);
              scrollRef.current?.scrollTo({ y: 0, animated: false });
            }}
          />
          <Control icon="share" label={t().art.shareShelf} busy={sharing} onPress={share} />
        </View>
      </View>
    </View>
  );
}

// The wall behind the shelf, with a warm pool of light falling on it when
// the lights are on.
function Wall({ lit }: { lit: boolean }) {
  return (
    <Svg style={StyleSheet.absoluteFill} preserveAspectRatio="none" viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="spot" cx="50" cy="22" rx="75" ry="55" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={SPOT} stopOpacity={lit ? 0.22 : 0.06} />
          <Stop offset="0.55" stopColor={SPOT} stopOpacity={lit ? 0.06 : 0.02} />
          <Stop offset="1" stopColor={SPOT} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill={lit ? WALL : WALL_DARK} />
      <Rect x="0" y="0" width="100" height="100" fill="url(#spot)" />
    </Svg>
  );
}

// `busy`: the picture is being made and the share sheet opened, which on
// iOS takes a second or two for a whole wall; a spinner in place of the
// glyph says the tap was heard.
function Control({
  icon,
  label,
  filled,
  busy = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  filled?: boolean;
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy }}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={({ pressed }) => [styles.control, pressed && styles.controlPressed]}
    >
      {busy ? <ActivityIndicator color={INK} /> : <Icon name={icon} size={20} tint={INK} filled={filled} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: WALL_DARK,
  },
  scroll: {
    flexGrow: 1,
  },
  card: {
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: WALL_DARK,
  },
  cardInner: {
    paddingHorizontal: spacing.lg,
    gap: spacing.xl,
  },
  plaque: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  plaqueTitle: {
    fontFamily: fonts.hand,
    fontSize: 26,
    lineHeight: 30,
    color: INK,
  },
  rule: {
    width: 36,
    height: 1,
    backgroundColor: BRASS,
  },
  plaqueLine: {
    fontSize: 13,
    letterSpacing: 0.4,
    color: INK_SOFT,
  },
  // The tray sits under the wall on the app's own paper, like a drawer.
  tray: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.xl,
    borderTopLeftRadius: radii.frame,
    borderTopRightRadius: radii.frame,
    marginTop: -radii.frame,
    backgroundColor: colors.background,
  },
  bar: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  barGroup: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  control: {
    width: BAR,
    height: BAR,
    borderRadius: BAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
  },
  controlPressed: {
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
});
