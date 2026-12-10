import { useWindowDimensions, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';

import { Icon, type IconName, Text } from '@/components/ui';
import { colors, radii, spacing, themed } from '@/theme';

// The quick-add arc over the round button in the tab bar: held down, the
// ways in fan out above it, and the finger picks one by the direction it
// is drawn in, not by landing on a coin.

export const ARC_RADIUS = 140;
const FROM = 196; // degrees: left, a little below level
const TO = 344; // degrees: right, a little below level, by way of the top
const DEAD_ZONE = 48;
const COIN = 54;

export function angleOf(index: number, count: number) {
  'worklet';
  return count === 1 ? 270 : FROM + ((TO - FROM) * index) / (count - 1);
}

// The way the finger points at, or -1 while it is still near the button
// or off to the side of every coin.
export function pointedAt(dx: number, dy: number, count: number) {
  'worklet';
  if (Math.hypot(dx, dy) < DEAD_ZONE) return -1;
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle < 0) angle += 360;
  const step = count > 1 ? (TO - FROM) / (count - 1) : 60;
  let best = -1;
  let nearest = step / 2 + 12;
  for (let i = 0; i < count; i++) {
    const off = Math.abs(angle - angleOf(i, count));
    if (off < nearest) {
      nearest = off;
      best = i;
    }
  }
  return best;
}

type ArcProps = {
  icons: IconName[];
  open: SharedValue<number>;
  pointed: SharedValue<number>;
  // The pointed way's name, drawn over the arc.
  label: string | null;
};

// The dimming that covers the screen behind the arc: a light wash of ink,
// so the paper coins stand out. It sits under the button, which stays lit
// on top of it.
export function QuickAddScrim({ open }: { open: SharedValue<number> }) {
  const { width, height } = useWindowDimensions();
  // A soft fade of its own rather than the arc's spring, which would flash
  // the whole screen at once.
  const shown = useDerivedValue(() => withTiming(open.get() > 0.02 ? 1 : 0, { duration: 220 }));
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() * 0.38 }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.scrim, { left: -width, top: -height, width: width * 2, height: height * 2 }, fade]}
    />
  );
}

// Drawn around a zero-size point at the button's centre.
export function QuickAddArc({ icons, open, pointed, label }: ArcProps) {
  const labelStyle = useAnimatedStyle(() => ({
    opacity: open.get() * (pointed.get() >= 0 ? 1 : 0),
  }));
  return (
    <View pointerEvents="none" style={styles.anchor}>
      {icons.map((icon, index) => (
        <Coin key={index} icon={icon} index={index} count={icons.length} open={open} pointed={pointed} />
      ))}
      <Animated.View style={[styles.labelSpot, labelStyle]}>
        {label ? (
          <View style={styles.label}>
            <Text variant="label" color="textOnAccent" numberOfLines={1}>
              {label}
            </Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

type CoinProps = { icon: IconName; index: number; count: number; open: SharedValue<number>; pointed: SharedValue<number> };

function Coin({ icon, index, count, open, pointed }: CoinProps) {
  const radians = (angleOf(index, count) * Math.PI) / 180;
  const x = Math.cos(radians) * ARC_RADIUS;
  const y = Math.sin(radians) * ARC_RADIUS;
  const lift = useDerivedValue(() => withTiming(pointed.get() === index ? 1 : 0, { duration: 120 }));

  const place = useAnimatedStyle(() => {
    // Each coin comes out a moment after the one before it, and all are in
    // place well before the spring settles, so its last sway moves none.
    const local = Math.min(Math.max(open.get() * 1.6 - index * 0.06, 0), 1);
    return {
      opacity: local,
      transform: [
        { translateX: x * local },
        { translateY: y * local },
        { scale: (0.4 + local * 0.6) * (1 + lift.get() * 0.28) },
      ],
    };
  });
  const ring = useAnimatedStyle(() => ({ opacity: lift.get() }));

  return (
    <Animated.View style={[styles.coin, place]}>
      <Icon name={icon} size={22} color="text" strokeWidth={1.75} />
      <Animated.View style={[styles.ring, ring]} />
    </Animated.View>
  );
}

const styles = themed(() => ({
  scrim: {
    position: 'absolute',
    backgroundColor: colors.shadow,
    opacity: 0,
  },
  anchor: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 0,
    height: 0,
    overflow: 'visible',
  },
  coin: {
    position: 'absolute',
    left: -COIN / 2,
    top: -COIN / 2,
    width: COIN,
    height: COIN,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.shadow,
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  ring: {
    position: 'absolute',
    left: -4,
    top: -4,
    right: -4,
    bottom: -4,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.accent,
  },
  // Centred over the top of the arc.
  labelSpot: {
    position: 'absolute',
    left: -120,
    width: 240,
    top: -ARC_RADIUS - COIN / 2 - spacing.md - 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
}));
