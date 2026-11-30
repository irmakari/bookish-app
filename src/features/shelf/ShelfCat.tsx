import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path } from 'react-native-svg';

export const CAT_WIDTH = 94;
const H = 58;
// The tail's own drawing, which hangs past the edge of the shelf.
const TAIL = { left: 74, top: 40, width: 24, height: 34 };
// The line the eyes sit on, which they close towards.
const EYE_Y = 33;

const FUR = '#F7F4EE';
const FUR_SHADE = '#E3DDD1';
const EAR = '#F0BDB8';
const NOSE = '#E59C9C';
const EYE = '#D9A441';
const EYE_RIM = '#9A7426';
const PUPIL = '#2A2018';

// What every cat on the shelf does: it breathes, blinks now and then, and
// sways its tail.
function useCatLife() {
  const breath = useSharedValue(0);
  const lids = useSharedValue(1);
  const sway = useSharedValue(0);

  useEffect(() => {
    breath.set(withRepeat(withTiming(1, { duration: 2300, easing: Easing.inOut(Easing.sin) }), -1, true));
    sway.set(withRepeat(withTiming(1, { duration: 2900, easing: Easing.inOut(Easing.sin) }), -1, true));
    // A slow blink every few seconds, sometimes two.
    const shut = { duration: 90, easing: Easing.in(Easing.quad) };
    const open = { duration: 150, easing: Easing.out(Easing.quad) };
    lids.set(
      withRepeat(
        withSequence(
          withDelay(3400, withTiming(0.08, shut)),
          withTiming(1, open),
          withDelay(4600, withTiming(0.08, shut)),
          withTiming(1, open),
          withDelay(220, withTiming(0.08, shut)),
          withTiming(1, open),
        ),
        -1,
        false,
      ),
    );
  }, [breath, lids, sway]);

  const body = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + breath.value * 0.035 }] }));
  const eyes = useAnimatedStyle(() => ({ transform: [{ scaleY: lids.value }] }));
  const tail = useAnimatedStyle(() => ({ transform: [{ rotate: `${-5 + sway.value * 11}deg` }] }));
  return { body, eyes, tail };
}

// A white British Shorthair lying on the shelf, watching the room: round
// cheeks, small ears set wide apart, amber eyes. Its tail hangs over the
// edge of the board.
export function ShelfCat({ label }: { label: string }) {
  const { body, eyes, tail } = useCatLife();

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.root}>
      <Animated.View style={[styles.tail, tail]}>
        <Svg width={TAIL.width} height={TAIL.height} viewBox={`0 0 ${TAIL.width} ${TAIL.height}`}>
          <Path d="M4 8 C 15 7, 18 16, 15 27" stroke={FUR_SHADE} strokeWidth={9.5} strokeLinecap="round" fill="none" />
          <Path d="M4 7.5 C 14 6.5, 17 15, 14.5 26.5" stroke={FUR} strokeWidth={8} strokeLinecap="round" fill="none" />
        </Svg>
      </Animated.View>

      <Animated.View style={[styles.layer, styles.body, body]}>
        <Svg width={CAT_WIDTH} height={H} viewBox={`0 0 ${CAT_WIDTH} ${H}`}>
          <Path d="M24 58 C 21 42, 32 25, 54 23 C 73 21, 89 31, 90 46 C 90.5 53, 88 58, 84 58 Z" fill={FUR} />
          {/* The haunch, and the shade under the belly. */}
          <Path d="M66 58 C 63 47, 71 39, 82 42" stroke={FUR_SHADE} strokeWidth={1.6} strokeLinecap="round" fill="none" />
          <Path d="M36 58 C 46 54, 62 54, 72 58 Z" fill={FUR_SHADE} opacity={0.7} />
        </Svg>
      </Animated.View>

      <Svg style={styles.layer} width={CAT_WIDTH} height={H} viewBox={`0 0 ${CAT_WIDTH} ${H}`}>
        {/* The chin's shadow on the chest. */}
        <Ellipse cx={27} cy={47.5} rx={15} ry={5} fill={FUR_SHADE} />
        {/* One paw tucked in, one stretched out in front. */}
        <Ellipse cx={43} cy={54.5} rx={8.5} ry={3.6} fill={FUR} />
        <Path d="M5.5 54.5 C 5.5 52, 8 50.8, 12 50.8 H30 V58 H9 C 7 58, 5.5 56.6, 5.5 54.5 Z" fill={FUR} />
        <Path d="M9.5 54.6 V57 M13 54.2 V57" stroke={FUR_SHADE} strokeWidth={1} strokeLinecap="round" />
        <Path d="M38 55 V57.2 M42 54.6 V57.2" stroke={FUR_SHADE} strokeWidth={1} strokeLinecap="round" />
        {/* Small ears, wide apart, pink inside. */}
        <Path d="M9.5 27 C 7.4 20.5, 8.4 15.8, 11.4 14 C 15.6 15, 19.6 18, 22 22 Z" fill={FUR} />
        <Path d="M40.5 27 C 42.6 20.5, 41.6 15.8, 38.6 14 C 34.4 15, 30.4 18, 28 22 Z" fill={FUR} />
        <Path d="M11.5 24.5 C 10.3 20.6, 10.8 18, 12.3 16.9 C 14.7 17.9, 16.9 19.9, 18.3 22.2 Z" fill={EAR} />
        <Path d="M38.5 24.5 C 39.7 20.6, 39.2 18, 37.7 16.9 C 35.3 17.9, 33.1 19.9, 31.7 22.2 Z" fill={EAR} />
        {/* A broad head with full cheeks. */}
        <Ellipse cx={25} cy={33.5} rx={18} ry={15} fill={FUR} />
        <Ellipse cx={13.5} cy={39} rx={8.5} ry={7.5} fill={FUR} />
        <Ellipse cx={36.5} cy={39} rx={8.5} ry={7.5} fill={FUR} />
        <Path d="M12 44.5 C 18 49, 32 49, 38 44.5" stroke={FUR_SHADE} strokeWidth={1.2} strokeLinecap="round" fill="none" />
        <Path d="M23.2 38.4 Q 25 37.7 26.8 38.4 L 25 40.6 Z" fill={NOSE} />
        <Path
          d="M25 40.6 V41.8 M25 41.8 Q 23.2 43.8 21.4 42.2 M25 41.8 Q 26.8 43.8 28.6 42.2"
          stroke="#B8A79D"
          strokeWidth={0.9}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M13 40.5 L3 39 M13 42.5 L3.5 43.5 M37 40.5 L47 39 M37 42.5 L46.5 43.5"
          stroke="#FFFFFF"
          strokeWidth={0.6}
          strokeLinecap="round"
          opacity={0.8}
        />
      </Svg>

      <Animated.View style={[styles.layer, styles.eyes, eyes]}>
        <Svg width={CAT_WIDTH} height={H} viewBox={`0 0 ${CAT_WIDTH} ${H}`}>
          <Circle cx={17.5} cy={EYE_Y} r={3.9} fill={EYE} stroke={EYE_RIM} strokeWidth={0.8} />
          <Circle cx={32.5} cy={EYE_Y} r={3.9} fill={EYE} stroke={EYE_RIM} strokeWidth={0.8} />
          <Ellipse cx={17.5} cy={EYE_Y} rx={1.5} ry={2.8} fill={PUPIL} />
          <Ellipse cx={32.5} cy={EYE_Y} rx={1.5} ry={2.8} fill={PUPIL} />
          <Circle cx={16.3} cy={EYE_Y - 1.5} r={0.9} fill="#FFFFFF" />
          <Circle cx={31.3} cy={EYE_Y - 1.5} r={0.9} fill="#FFFFFF" />
        </Svg>
      </Animated.View>
    </View>
  );
}

export const TABBY_WIDTH = 62;
const TABBY = {
  height: 84,
  tail: { left: 40, top: 66, width: 24, height: 34 },
  eyeY: 26,
  fur: '#8E7C68',
  furLight: '#B5A28B',
  stripe: '#4A4036',
  chin: '#F4EFE6',
  ear: '#C7A092',
  nose: '#B9776C',
  eye: '#B4CF85',
  pupil: '#1E1A16',
};

// A grey-brown tabby sitting up straight: tall ears, wide green eyes, a
// white chin, an M of stripes on its forehead. Its tail comes round and
// hangs over the edge of the board.
export function ShelfTabby({ label }: { label: string }) {
  const { body, eyes, tail } = useCatLife();
  const box = `0 0 ${TABBY_WIDTH} ${TABBY.height}`;

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={styles.tabby}>
      <Animated.View style={[styles.tabbyTail, tail]}>
        <Svg width={TABBY.tail.width} height={TABBY.tail.height} viewBox={`0 0 ${TABBY.tail.width} ${TABBY.tail.height}`}>
          <Path d="M4 10 C 14 9, 17 17, 14.5 27" stroke={TABBY.fur} strokeWidth={7.5} strokeLinecap="round" fill="none" />
          <Path d="M10.5 7 L9.5 13.6 M13.4 14.6 L19 13 M12.2 20.6 L18.6 21.4" stroke={TABBY.stripe} strokeWidth={2} />
          <Circle cx={14.4} cy={27.2} r={3.7} fill={TABBY.stripe} />
        </Svg>
      </Animated.View>

      <Animated.View style={[styles.layer, styles.body, body]}>
        <Svg width={TABBY_WIDTH} height={TABBY.height} viewBox={box}>
          <Path d="M11 84 C 6.5 62, 11 43, 28 37 C 45 43, 49.5 62, 45 84 Z" fill={TABBY.fur} />
          {/* The haunches, the paler chest, and the stripes down each side. */}
          <Ellipse cx={13.5} cy={76.5} rx={7.5} ry={7.5} fill={TABBY.fur} />
          <Ellipse cx={42.5} cy={76.5} rx={7.5} ry={7.5} fill={TABBY.fur} />
          <Ellipse cx={28} cy={57} rx={8.5} ry={12} fill={TABBY.furLight} opacity={0.7} />
          <Path
            d="M12.5 56 Q 16 54.5 18 58 M11 63.5 Q 15 62 17.5 65.5 M8.5 73 Q 12 70.5 16 73.5 M43.5 56 Q 40 54.5 38 58 M45 63.5 Q 41 62 38.5 65.5 M47.5 73 Q 44 70.5 40 73.5"
            stroke={TABBY.stripe}
            strokeWidth={1.8}
            strokeLinecap="round"
            fill="none"
          />
          <Path d="M22.5 47 Q 28 50 33.5 47 M21 52.5 Q 28 56 35 52.5" stroke={TABBY.stripe} strokeWidth={1.6} strokeLinecap="round" fill="none" />
          {/* Front legs, side by side, with their bands. */}
          <Path d="M20 62 H27 V81 C 27 83, 25.8 84, 24 84 H21.5 C 20 84, 19 83, 19.2 81 Z" fill={TABBY.furLight} />
          <Path d="M29 62 H36 L36.8 81 C 37 83, 36 84, 34.5 84 H32 C 30.2 84, 29 83, 29 81 Z" fill={TABBY.furLight} />
          <Path d="M20 67 H26.8 M19.8 73 H26.8 M29.2 67 H36.2 M29.2 73 H36.4" stroke={TABBY.stripe} strokeWidth={1.5} opacity={0.75} />
          <Path d="M22 81.5 V83.4 M24.4 81.5 V83.4 M31.8 81.5 V83.4 M34.2 81.5 V83.4" stroke={TABBY.stripe} strokeWidth={0.8} strokeLinecap="round" opacity={0.7} />
        </Svg>
      </Animated.View>

      <Svg style={styles.layer} width={TABBY_WIDTH} height={TABBY.height} viewBox={box}>
        {/* Tall ears, pink inside. */}
        <Path d="M13 21 C 11.5 13, 11.5 7, 12.5 3 C 17 5.5, 21.5 10, 24.5 15 Z" fill={TABBY.fur} />
        <Path d="M43 21 C 44.5 13, 44.5 7, 43.5 3 C 39 5.5, 34.5 10, 31.5 15 Z" fill={TABBY.fur} />
        <Path d="M14.6 18 C 13.6 13, 13.6 9.5, 14.2 7 C 17 9, 19.6 12, 21.4 15.2 Z" fill={TABBY.ear} />
        <Path d="M41.4 18 C 42.4 13, 42.4 9.5, 41.8 7 C 39 9, 36.4 12, 34.6 15.2 Z" fill={TABBY.ear} />
        <Ellipse cx={28} cy={26} rx={16.5} ry={13.5} fill={TABBY.fur} />
        {/* The M on the forehead, and the stripes out from the eyes and cheeks. */}
        <Path
          d="M23.6 13.6 V19 M28 12.8 V19.6 M32.4 13.6 V19 M17.4 24 L12.6 21.8 M38.6 24 L43.4 21.8 M12.4 28.6 L16.4 29.2 M43.6 28.6 L39.6 29.2 M13.6 32.8 L17.2 32.4 M42.4 32.8 L38.8 32.4"
          stroke={TABBY.stripe}
          strokeWidth={1.6}
          strokeLinecap="round"
          fill="none"
        />
        {/* A pale muzzle over a white chin. */}
        <Ellipse cx={28} cy={33} rx={7} ry={4.6} fill={TABBY.furLight} />
        <Ellipse cx={28} cy={37} rx={4.6} ry={2.6} fill={TABBY.chin} />
        <Path d="M26.2 30.4 Q 28 29.7 29.8 30.4 L 28 32.6 Z" fill={TABBY.nose} />
        <Path
          d="M28 32.6 V33.8 M28 33.8 Q 26.2 35.6 24.6 34.2 M28 33.8 Q 29.8 35.6 31.4 34.2"
          stroke={TABBY.stripe}
          strokeWidth={0.9}
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M23 33 L6 29.5 M23 34.2 L5.5 35 M23.4 35.4 L7.5 40 M33 33 L50 29.5 M33 34.2 L50.5 35 M32.6 35.4 L48.5 40"
          stroke="#FFFFFF"
          strokeWidth={0.6}
          strokeLinecap="round"
          opacity={0.85}
        />
      </Svg>

      <Animated.View style={[styles.layer, styles.tabbyEyes, eyes]}>
        <Svg width={TABBY_WIDTH} height={TABBY.height} viewBox={box}>
          <Circle cx={21.3} cy={TABBY.eyeY} r={4} fill={TABBY.eye} stroke={TABBY.pupil} strokeWidth={0.9} />
          <Circle cx={34.7} cy={TABBY.eyeY} r={4} fill={TABBY.eye} stroke={TABBY.pupil} strokeWidth={0.9} />
          <Circle cx={21.3} cy={TABBY.eyeY} r={2.5} fill={TABBY.pupil} />
          <Circle cx={34.7} cy={TABBY.eyeY} r={2.5} fill={TABBY.pupil} />
          <Circle cx={20.2} cy={TABBY.eyeY - 1.4} r={0.9} fill="#FFFFFF" />
          <Circle cx={33.6} cy={TABBY.eyeY - 1.4} r={0.9} fill="#FFFFFF" />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    width: CAT_WIDTH,
    height: H,
  },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  body: {
    transformOrigin: 'bottom',
  },
  eyes: {
    width: CAT_WIDTH,
    height: H,
    transformOrigin: [CAT_WIDTH / 2, EYE_Y, 0],
  },
  tabby: {
    width: TABBY_WIDTH,
    height: TABBY.height,
  },
  tabbyEyes: {
    width: TABBY_WIDTH,
    height: TABBY.height,
    transformOrigin: [TABBY_WIDTH / 2, TABBY.eyeY, 0],
  },
  tabbyTail: {
    position: 'absolute',
    left: TABBY.tail.left,
    top: TABBY.tail.top,
    width: TABBY.tail.width,
    height: TABBY.tail.height,
    transformOrigin: [4, 10, 0],
  },
  tail: {
    position: 'absolute',
    left: TAIL.left,
    top: TAIL.top,
    width: TAIL.width,
    height: TAIL.height,
    transformOrigin: [4, 8, 0],
  },
});
