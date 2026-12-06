import { type Href, router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Button, Text } from '@/components/ui';
import { markOnboardingSeen } from '@/features/onboarding/onboardingSeen';
import {
  ChallengeScene,
  ClubScene,
  DecorScene,
  FeedScene,
  PaintingScene,
  ReadingRoomScene,
  ShelveScene,
  ShelfScene,
  StampScene,
} from '@/features/onboarding/StoryScenes';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

// The only movement on a page: it fades in, briefly, as it comes.
const GENTLE = FadeIn.duration(220);

// How long a page stays before the next one, unless the reader taps on.
const PAGE_MS = 5500;
// Held longer than this, a press pauses the story instead of turning a page.
const HOLD_MS = 220;

type Page = { eyebrow: string; title: string; body: string; scene: () => ReactNode };

const pages: Page[] = [
  {
    eyebrow: 'Rafın',
    title: 'Okuduğun her kitap rafında bir sırt olur',
    body: 'Rengi kapağından, kalınlığı sayfa sayısından gelir.',
    scene: () => <ShelfScene />,
  },
  {
    eyebrow: 'Senin köşen',
    title: 'Rafını istediğin gibi düzenle',
    body: 'Kedi, bitki, mum… Kitapları basılı tutup istediğin rafa taşı.',
    scene: () => <DecorScene />,
  },
  {
    eyebrow: 'Ayın tablosu',
    title: 'Okuduğun her gün tablonun bir parçası boyanır',
    body: 'Ayı her gün okuyarak bitirirsen tablo tamamlanır, rafına asarsın.',
    scene: () => <PaintingScene />,
  },
  {
    eyebrow: 'Akış',
    title: 'Arkadaşların ne okuyor, gör',
    body: 'Değerlendirmeler, okurken düşülen notlar ve alıntılar.',
    scene: () => <FeedScene />,
  },
  {
    eyebrow: 'Meydan okuma',
    title: 'Arkadaşlarına meydan oku',
    body: 'Bu ay en çok sayfayı kim okuyacak? Bir hafta hiç ara vermeden okuyabilecek misin?',
    scene: () => <ChallengeScene />,
  },
  {
    eyebrow: 'Kitap kulübü',
    title: 'Aynı kitabı birlikte oku',
    body: 'Kim hangi sayfada, görün. Senden ileride yazılanlar mühürlü kalır.',
    scene: () => <ClubScene />,
  },
  {
    eyebrow: 'Okuma odası',
    title: 'Kulübünle aynı kafede oku',
    body: 'Bir masaya otur, kitabını aç. Kim okuyor görürsün; kalkınca süren rafına işlenir.',
    scene: () => <ReadingRoomScene />,
  },
  {
    eyebrow: 'Koleksiyonun',
    title: 'Bitirdiğin her kitap bir pul olur',
    body: 'Puanların, istatistiklerin ve yıl sonunda Wrapped’in hazır.',
    scene: () => <StampScene />,
  },
];

// The welcome story: a few pages that play on their own, like a story on a
// social app. Tap the right side for the next page, the left for the one
// before, hold to pause. Ends on the reader's first step: adding a book.
export default function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // `?page=3` opens on a given page, for checking one without waiting.
  const { page } = useLocalSearchParams<{ page?: string }>();
  const [index, setIndex] = useState(() => Math.min(pages.length, Math.max(0, Number(page) || 0)));
  const progress = useSharedValue(0);
  const pressedAt = useRef(0);
  const pressedX = useRef(0);
  const last = index === pages.length;

  const finish = useCallback((then?: Href) => {
    markOnboardingSeen();
    if (router.canGoBack()) router.back();
    else router.replace('/');
    if (then) setTimeout(() => router.push(then), 50);
  }, []);

  const go = useCallback((by: 1 | -1) => {
    setIndex((current) => Math.max(0, Math.min(pages.length, current + by)));
  }, []);

  const play = useCallback(
    (from: number) => {
      progress.set(from);
      progress.set(
        withTiming(1, { duration: PAGE_MS * (1 - from), easing: Easing.linear }, (done) => {
          if (done) scheduleOnRN(go, 1);
        }),
      );
    },
    [progress, go],
  );

  // Each page starts from empty; the last one, the first step, waits.
  useEffect(() => {
    if (last) {
      cancelAnimation(progress);
      progress.set(1);
      return;
    }
    play(0);
  }, [index, last, play, progress]);

  // Where the finger came down decides the way: the left third goes back,
  // the rest goes on. Read on the way down, where it is always reported.
  const onPressIn = (event: GestureResponderEvent) => {
    pressedAt.current = Date.now();
    pressedX.current = event.nativeEvent.pageX ?? event.nativeEvent.locationX;
    cancelAnimation(progress);
  };
  const onPressOut = () => {
    const held = Date.now() - pressedAt.current > HOLD_MS;
    if (held) {
      if (!last) play(progress.get());
      return;
    }
    tapFeedback();
    go(pressedX.current < width / 3 ? -1 : 1);
  };

  const current = pages[index];

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm, paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
      <View style={styles.bars}>
        {[...pages, null].map((_, barIndex) => (
          <Bar key={barIndex} state={barIndex < index ? 'done' : barIndex > index ? 'todo' : 'now'} progress={progress} />
        ))}
      </View>
      <View style={styles.top}>
        <Text variant="eyebrow" color="textSecondary">
          Bookish
        </Text>
        {last ? null : (
          <Pressable accessibilityRole="button" onPress={() => finish()} hitSlop={spacing.md}>
            <Text variant="label" color="textSecondary">
              Geç
            </Text>
          </Pressable>
        )}
      </View>

      {last ? (
        <View style={styles.page}>
          {/* No page after this one: a tap on the left goes back, the rest stays. */}
          <Pressable
            style={styles.scene}
            onPressIn={onPressIn}
            onPress={() => {
              if (pressedX.current >= width / 3) return;
              tapFeedback();
              go(-1);
            }}
            accessibilityLabel="Önceki sayfa için sola dokun"
          >
            <ShelveScene />
          </Pressable>
          <Animated.View entering={GENTLE} style={styles.copy}>
            <Text variant="eyebrow" color="accent">
              Başlayalım
            </Text>
            <Text variant="title">İlk kitabını rafına koy</Text>
            <Text color="textSecondary">Adıyla ara ya da arka kapaktaki barkodu okut.</Text>
          </Animated.View>
          <View style={styles.actions}>
            <Button icon="search" label="Kitap ara" onPress={() => finish('/add/search')} />
            <Button variant="secondary" icon="barcode" label="Barkod okut" onPress={() => finish('/add/scan')} />
            <Button variant="quiet" label="Sonra eklerim" onPress={() => finish()} />
          </View>
        </View>
      ) : (
        <Pressable
          style={styles.page}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          accessibilityRole="button"
          accessibilityLabel={`${current.title}. Sonraki sayfa için dokun.`}
        >
          {/* Keyed by page, so each new page fades in. */}
          <Animated.View key={index} entering={GENTLE} style={styles.scene}>
            {current.scene()}
          </Animated.View>
          <Animated.View key={`copy-${index}`} entering={GENTLE} style={styles.copy}>
            <Text variant="eyebrow" color="accent">
              {current.eyebrow}
            </Text>
            <Text variant="title">{current.title}</Text>
            <Text color="textSecondary">{current.body}</Text>
          </Animated.View>
        </Pressable>
      )}
    </View>
  );
}

// One segment of the strip at the top: full, filling, or empty.
function Bar({ state, progress }: { state: 'done' | 'now' | 'todo'; progress: { value: number } }) {
  const fill = useAnimatedStyle(() => ({
    width: `${(state === 'done' ? 1 : state === 'todo' ? 0 : progress.value) * 100}%`,
  }));
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.barFill, fill]} />
    </View>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    paddingHorizontal: spacing.screen,
    backgroundColor: colors.background,
  },
  bars: {
    flexDirection: 'row',
    gap: 4,
  },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.text,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
  },
  // The picture and its words sit together in the middle of the page.
  page: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.xxl,
  },
  scene: {
    justifyContent: 'center',
  },
  copy: {
    gap: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
}));
