import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { showToast } from '@/components/ui';
import { useAwake } from '@/lib/awake';
import { tapFeedback } from '@/lib/haptics';
import { colors } from '@/theme';

const W = 30;
const H = 62;

type ShelfCandleProps = {
  // Days in a row with some reading; 0 when the run is broken.
  streak: number;
  // Whether today has had reading yet. The flame only burns once it has.
  litToday: boolean;
};

// The reading candle. It burns on days with reading and goes out on days
// without; a longer run burns a little brighter. Missing a day costs
// nothing but the flame.
export function ShelfCandle({ streak, litToday }: ShelfCandleProps) {
  // Grows from a small flame to about half again as big over a month.
  const size = 0.85 + Math.min(streak, 30) / 60;
  const flicker = useSharedValue(1);
  const smoke = useSharedValue(0);
  const awake = useAwake();

  useEffect(() => {
    // Out of view the flame stands still (or the wick is cold).
    if (!awake) {
      cancelAnimation(flicker);
      cancelAnimation(smoke);
      flicker.set(litToday ? 1 : 0);
      smoke.set(litToday ? 0 : 1);
      return;
    }
    if (litToday) {
      flicker.set(
        withRepeat(
          withSequence(
            withTiming(1.1, { duration: 420, easing: Easing.inOut(Easing.quad) }),
            withTiming(0.94, { duration: 520, easing: Easing.inOut(Easing.quad) }),
          ),
          -1,
          true,
        ),
      );
      smoke.set(0);
    } else {
      flicker.set(0);
      smoke.set(withRepeat(withDelay(300, withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) })), -1, false));
    }
  }, [awake, litToday, flicker, smoke]);

  const flame = useAnimatedStyle(() => ({
    opacity: flicker.value ? 1 : 0,
    transform: [{ scaleY: flicker.value * size }, { scaleX: size / Math.max(0.9, flicker.value) }],
  }));

  const wisp = useAnimatedStyle(() => ({
    opacity: (1 - smoke.value) * 0.6,
    transform: [{ translateY: -smoke.value * 16 }, { translateX: Math.sin(smoke.value * 6) * 2 }],
  }));

  const explain = () => explainCandle(streak, litToday);

  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={litToday ? `Okuma mumu, ${streak} gündür yanıyor` : 'Okuma mumu, sönük'}
      onAccessibilityTap={explain}
      style={styles.root}
    >
      {litToday ? (
        <Animated.View style={[styles.flame, flame]} pointerEvents="none">
          <Svg width={W} height={30} viewBox="0 0 30 30">
            <Circle cx={15} cy={16} r={13} fill={colors.bulb} opacity={0.2} />
            <Circle cx={15} cy={16} r={7} fill={colors.bulb} opacity={0.32} />
            <Path d="M15 6 C 19.5 11.5, 19.5 18, 15 21 C 10.5 18, 10.5 11.5, 15 6Z" fill="#F4B544" />
            <Path d="M15 12.5 C 16.8 15, 16.8 18.5, 15 20 C 13.2 18.5, 13.2 15, 15 12.5Z" fill="#FFF1C9" />
          </Svg>
        </Animated.View>
      ) : (
        <Animated.View style={[styles.flame, wisp]} pointerEvents="none">
          <Svg width={W} height={30} viewBox="0 0 30 30">
            <Path d="M15 22 C 12 18, 18 15, 15 11 C 12 7, 17 5, 15 2" stroke="#BDB6AC" strokeWidth={1.4} fill="none" strokeLinecap="round" />
          </Svg>
        </Animated.View>
      )}
      <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
        {/* The wick, blackened once it has burned. */}
        <Path d="M15 21 V25" stroke={litToday ? '#3A2A20' : '#1A1410'} strokeWidth={1.4} />
        {/* Wax that has burned down a little with the run. */}
        <Rect x={7} y={25} width={16} height={31} rx={2} fill="#F1E6D2" />
        <Path d="M18 25 C 18 30, 20 31, 20 34" stroke="#E2D4BC" strokeWidth={2} fill="none" />
        {streak > 3 ? <Path d="M10 25 C 10 28, 9 29, 9 31" stroke="#E2D4BC" strokeWidth={1.6} fill="none" /> : null}
        <Rect x={4} y={55} width={22} height={7} rx={3} fill="#B08A4E" />
      </Svg>
      {/* A soft pool of light on the shelf around a lit candle. */}
      {litToday ? <View style={[styles.glow, { opacity: 0.08 + Math.min(streak, 30) / 250 }]} pointerEvents="none" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: W,
    height: H,
    alignItems: 'center',
  },
  flame: {
    position: 'absolute',
    top: -4,
    left: 0,
    width: W,
    height: 30,
    transformOrigin: 'bottom',
  },
  glow: {
    position: 'absolute',
    bottom: -2,
    width: 44,
    height: 10,
    borderRadius: 22,
    backgroundColor: '#FFE3A8',
  },
});

// What a tap on the candle says. The shelf calls this from its own gesture,
// which would otherwise swallow a tap on the candle.
export function explainCandle(streak: number, litToday: boolean) {
  tapFeedback();
  if (litToday) {
    showToast(streak > 1 ? `Mumun ${streak} gündür yanıyor` : 'Mumun bugün yandı');
  } else if (streak > 0) {
    showToast(`${streak} günlük mumun bekliyor. Bugün bir sayfa oku, sönmesin`);
  } else {
    showToast('Mum söndü. Bir sayfa okuyunca yeniden yanar');
  }
}
