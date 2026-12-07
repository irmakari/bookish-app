import { Image } from 'expo-image';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, type LayoutChangeEvent, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Button, Screen, showToast, Text, TopBar } from '@/components/ui';
import { type CropPurpose, finishCoverCrop } from '@/features/book/coverCrop';
import { type Box, type CoverDraft, cropCover, draftCover, spineColour } from '@/lib/bookPhoto';
import { colors, spacing, themed, withAlpha } from '@/theme';
import { t } from '@/i18n';

// The smallest frame, in points on screen, so a corner can still be held.
const MIN_SIDE = 56;
// How far outside the frame's corner a finger still catches it.
const HANDLE = 44;
// Under the photo; the frame and its corners are white on it.
const CROP_TABLE = '#1A1714';
const FRAME = '#FFFFFF';
const INSET = HANDLE / 2;

type Corner = { left: boolean; top: boolean };
const corners: Corner[] = [
  { left: true, top: true },
  { left: false, top: true },
  { left: true, top: false },
  { left: false, top: false },
];

// Where the photo sits inside the area given to it, drawn whole.
type Fit = { x: number; y: number; width: number; height: number; scale: number };

function fitPhoto(area: { width: number; height: number }, photo: { width: number; height: number }): Fit {
  const scale = Math.min(area.width / photo.width, area.height / photo.height);
  const width = photo.width * scale;
  const height = photo.height * scale;
  return { x: (area.width - width) / 2, y: (area.height - height) / 2, width, height, scale };
}

// Sets the frame for a book cover on a picked photo. The frame starts on the
// book, found by its edges, and the reader nudges it until it sits right.
export default function CoverCropScreen() {
  const { uri, purpose = 'cover' } = useLocalSearchParams<{ uri: string; purpose?: CropPurpose }>();
  // A planner's open first spread rather than a cover.
  const spread = purpose === 'spread';
  const heading = {
    cover: { title: t().crop.title, subtitle: t().crop.subtitle },
    planner: { title: t().planner.coverCropTitle, subtitle: t().planner.coverCropSubtitle },
    spread: { title: t().planner.cropTitle, subtitle: t().planner.cropSubtitle },
  }[purpose];
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const [draft, setDraft] = useState<CoverDraft | null>(null);
  const [area, setArea] = useState<{ width: number; height: number } | null>(null);
  const [spine, setSpine] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const answered = useRef(false);

  // The frame, in points over the photo as drawn.
  const left = useSharedValue(0);
  const top = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const bounds = useSharedValue({ width: 0, height: 0 });
  const start = useSharedValue({ left: 0, top: 0, width: 0, height: 0 });

  useEffect(() => {
    let live = true;
    draftCover(uri)
      .then((next) => {
        if (!live) return;
        setDraft(next);
        setSpine(spineColour(next, next.suggested));
      })
      .catch(() => {
        showToast(t().crop.cantOpen);
        router.back();
      });
    return () => {
      live = false;
    };
  }, [uri]);

  // Leaving any other way than the buttons (the back chevron) counts as
  // backing out. Tied to the page being removed, not to the component
  // unmounting, which a reload while developing also does.
  useEffect(
    () =>
      navigation.addListener('beforeRemove', () => {
        if (!answered.current) finishCoverCrop(null);
      }),
    [navigation],
  );

  const fit = draft && area ? fitPhoto(area, draft) : null;

  // Puts the frame on the suggested book once the photo has a place. An open
  // spread is wider than any cover the finder looks for, and is often the
  // whole picture (a screenshot of a design): the frame starts on all of it.
  useEffect(() => {
    if (!draft || !fit) return;
    bounds.set({ width: fit.width, height: fit.height });
    const start = spread ? { x: 0, y: 0, width: draft.width, height: draft.height } : draft.suggested;
    left.set(start.x * fit.scale);
    top.set(start.y * fit.scale);
    width.set(start.width * fit.scale);
    height.set(start.height * fit.scale);
    // Only when the photo or its room changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft, fit?.width, fit?.height]);

  const frameInPhoto = (): Box | null => {
    if (!fit) return null;
    return {
      x: left.get() / fit.scale,
      y: top.get() / fit.scale,
      width: width.get() / fit.scale,
      height: height.get() / fit.scale,
    };
  };

  const refreshSpine = () => {
    const box = frameInPhoto();
    if (draft && box) setSpine(spineColour(draft, box));
  };

  const move = Gesture.Pan()
    .onStart(() => {
      start.set({ left: left.get(), top: top.get(), width: width.get(), height: height.get() });
    })
    .onUpdate((event) => {
      const s = start.get();
      const b = bounds.get();
      left.set(Math.min(Math.max(0, s.left + event.translationX), b.width - s.width));
      top.set(Math.min(Math.max(0, s.top + event.translationY), b.height - s.height));
    })
    .onEnd(() => {
      scheduleOnRN(refreshSpine);
    });

  const resize = (corner: Corner) =>
    Gesture.Pan()
      .onStart(() => {
        start.set({ left: left.get(), top: top.get(), width: width.get(), height: height.get() });
      })
      .onUpdate((event) => {
        const s = start.get();
        const b = bounds.get();
        if (corner.left) {
          const right = s.left + s.width;
          const next = Math.min(Math.max(0, s.left + event.translationX), right - MIN_SIDE);
          left.set(next);
          width.set(right - next);
        } else {
          width.set(Math.min(Math.max(MIN_SIDE, s.width + event.translationX), b.width - s.left));
        }
        if (corner.top) {
          const bottom = s.top + s.height;
          const next = Math.min(Math.max(0, s.top + event.translationY), bottom - MIN_SIDE);
          top.set(next);
          height.set(bottom - next);
        } else {
          height.set(Math.min(Math.max(MIN_SIDE, s.height + event.translationY), b.height - s.top));
        }
      })
      .onEnd(() => {
        scheduleOnRN(refreshSpine);
      });

  const frame = useAnimatedStyle(() => ({
    left: left.value,
    top: top.value,
    width: width.value,
    height: height.value,
  }));
  // The photo outside the frame is dimmed by one very thick border around
  // a hole the size of the frame; the photo's edges clip the rest. One piece,
  // so no seams show where separate bands would meet.
  const dim = useAnimatedStyle(() => {
    // As thick as the photo is long reaches every edge, and no thicker:
    // a layer many screens wide is not drawn at all on iOS.
    const reach = Math.max(bounds.value.width, bounds.value.height);
    return {
      left: left.value - reach,
      top: top.value - reach,
      width: width.value + reach * 2,
      height: height.value + reach * 2,
      borderWidth: reach,
    };
  });

  const close = () => {
    answered.current = true;
    finishCoverCrop(null);
    router.back();
  };

  const use = async () => {
    const box = frameInPhoto();
    if (!draft || !box) return;
    setSaving(true);
    try {
      const cover = await cropCover(draft, box);
      answered.current = true;
      finishCoverCrop(cover);
      router.back();
    } catch {
      setSaving(false);
      showToast(t().crop.cantCut);
    }
  };

  const onArea = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    // Room kept round the photo for the corners that stand outside it.
    setArea({ width: w - INSET * 2, height: h - INSET * 2 });
  };

  return (
    <Screen padded={false} edges={['top']}>
      <View style={styles.bar}>
        <TopBar title={heading.title} subtitle={heading.subtitle} />
      </View>

      <View style={styles.area} onLayout={onArea}>
        {fit && draft ? (
          <View style={[styles.photo, { left: fit.x + INSET, top: fit.y + INSET, width: fit.width, height: fit.height }]}>
            <Image source={{ uri }} style={styles.fill} contentFit="fill" />
            <View pointerEvents="none" style={styles.clip}>
              <Animated.View style={[styles.dim, dim]} />
            </View>
            <GestureDetector gesture={move}>
              <Animated.View
                style={[styles.frame, frame]}
                accessibilityLabel={t().crop.frame}
              />
            </GestureDetector>
            {corners.map((corner) => (
              <CornerHandle
                key={`${corner.left}-${corner.top}`}
                corner={corner}
                gesture={resize(corner)}
                left={left}
                top={top}
                width={width}
                height={height}
              />
            ))}
          </View>
        ) : (
          <ActivityIndicator style={styles.fill} color={colors.textMuted} />
        )}
      </View>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        {purpose !== 'cover' ? null : (
          <View style={styles.spineRow}>
            <View style={[styles.spine, { backgroundColor: spine ?? colors.border }]} />
            <Text variant="small" color="textSecondary" style={styles.spineNote}>
              {t().crop.spineNote}
            </Text>
          </View>
        )}
        <View style={styles.buttons}>
          <Button label={t().common.cancel} variant="secondary" onPress={close} style={styles.button} />
          <Button label={t().crop.use} onPress={use} loading={saving} disabled={!fit || saving} style={styles.button} />
        </View>
      </View>
    </Screen>
  );
}

// A corner of the frame, beside it rather than inside so the half of it
// that hangs outside the frame still takes a finger.
function CornerHandle({
  corner,
  gesture,
  left,
  top,
  width,
  height,
}: {
  corner: Corner;
  gesture: ReturnType<typeof Gesture.Pan>;
  left: SharedValue<number>;
  top: SharedValue<number>;
  width: SharedValue<number>;
  height: SharedValue<number>;
}) {
  const place = useAnimatedStyle(() => ({
    left: left.value + (corner.left ? 0 : width.value) - HANDLE / 2,
    top: top.value + (corner.top ? 0 : height.value) - HANDLE / 2,
  }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.handle, place]}>
        <View
          style={[
            styles.notch,
            corner.left ? styles.notchLeft : styles.notchRight,
            corner.top ? styles.notchTop : styles.notchBottom,
          ]}
        />
      </Animated.View>
    </GestureDetector>
  );
}

const styles = themed(() => ({
  // The same gutters as every other page, so the bar sits where it does there.
  bar: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  // A dark table under the photo, in every theme, so the white frame and
  // its corners show even where they sit on the photo's own edges.
  area: {
    flex: 1,
    marginHorizontal: spacing.screen,
    marginVertical: spacing.sm,
    borderRadius: 16,
    backgroundColor: CROP_TABLE,
  },
  fill: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  photo: {
    position: 'absolute',
    overflow: 'visible',
  },
  clip: {
    position: 'absolute',
    left: 0,
    top: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  dim: {
    position: 'absolute',
    borderColor: withAlpha(colors.shadow, 0.55),
  },
  frame: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: FRAME,
  },
  handle: {
    position: 'absolute',
    width: HANDLE,
    height: HANDLE,
  },
  // An L at each corner, the usual sign that a frame can be pulled.
  notch: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderColor: FRAME,
  },
  notchLeft: { left: HANDLE / 2 - 3, borderLeftWidth: 5 },
  notchRight: { right: HANDLE / 2 - 3, borderRightWidth: 5 },
  notchTop: { top: HANDLE / 2 - 3, borderTopWidth: 5 },
  notchBottom: { bottom: HANDLE / 2 - 3, borderBottomWidth: 5 },
  footer: {
    gap: spacing.md,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
  },
  spineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  spine: {
    width: 18,
    height: 56,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  spineNote: {
    flex: 1,
  },
  buttons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  button: {
    flex: 1,
  },
}));
