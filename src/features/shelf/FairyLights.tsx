import { type ReactNode, useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useAwake } from '@/lib/awake';
import { colors } from '@/theme';

export const LIGHTS_HEIGHT = 40;

// How far each swag of wire hangs below its hooks.
const SAG = 9;
const HOOK_Y = 3;
// Bulbs glow in three groups, each on its own slow beat.
const GROUPS = 3;

type Bulb = { x: number; y: number; group: number };

// The wire hangs in swags from brass hooks under the board above, a few
// bulbs on each. Every other shelf is hung half a swag along, so the rows
// do not line up.
function hang(width: number, seed: number) {
  const swags = Math.max(2, Math.round(width / 110));
  const span = width / swags;
  const shift = seed % 2 === 0 ? 0 : span / 2;
  const hooks: number[] = [];
  for (let x = shift === 0 ? 0 : -shift; x <= width + 0.5; x += span) hooks.push(x);
  if (hooks[hooks.length - 1] < width - 0.5) hooks.push(hooks[hooks.length - 1] + span);

  let wire = '';
  const bulbs: Bulb[] = [];
  for (let i = 0; i < hooks.length - 1; i++) {
    const from = hooks[i];
    const to = hooks[i + 1];
    wire += `M${from.toFixed(1)} ${HOOK_Y} Q${((from + to) / 2).toFixed(1)} ${HOOK_Y + SAG * 2} ${to.toFixed(1)} ${HOOK_Y} `;
    const each = Math.max(3, Math.round(span / 30));
    for (let j = 0; j < each; j++) {
      const t = (j + 0.5) / each;
      const x = from + (to - from) * t;
      if (x < 5 || x > width - 5) continue;
      bulbs.push({ x, y: HOOK_Y + 4 * SAG * t * (1 - t), group: (i * 2 + j + seed) % GROUPS });
    }
  }
  return { wire, bulbs, hooks: hooks.filter((x) => x > 1 && x < width - 1) };
}

type FairyLightsProps = {
  width: number;
  // Which shelf this is, so neighbouring strings differ.
  seed: number;
  // Switched off, the string still hangs there, dark.
  lit: boolean;
};

// A string of small warm bulbs along the top of a shelf, glowing softly in
// and out.
export function FairyLights({ width, seed, lit }: FairyLightsProps) {
  const glowId = `glow-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { wire, bulbs, hooks } = hang(width, seed);
  const beat = useSharedValue(0);
  const awake = useAwake();

  useEffect(() => {
    if (!awake) {
      cancelAnimation(beat);
      return;
    }
    beat.set(lit ? withDelay(seed * 180, withRepeat(withTiming(1, { duration: 5200, easing: Easing.linear }), -1, false)) : 0);
  }, [awake, lit, seed, beat]);

  return (
    <View style={[styles.root, { width }]} pointerEvents="none">
      {lit
        ? Array.from({ length: GROUPS }, (_, group) => (
            <Halos key={group} group={group} beat={beat} width={width}>
              <Defs>
                <RadialGradient id={glowId} cx="50%" cy="50%" r="50%">
                  <Stop offset="0" stopColor={colors.bulb} stopOpacity={0.5} />
                  <Stop offset="0.35" stopColor={colors.bulb} stopOpacity={0.2} />
                  <Stop offset="1" stopColor={colors.bulb} stopOpacity={0} />
                </RadialGradient>
              </Defs>
              {bulbs
                .filter((bulb) => bulb.group === group)
                .map((bulb, index) => (
                  <Circle key={index} cx={bulb.x} cy={bulb.y + 6} r={15} fill={`url(#${glowId})`} />
                ))}
            </Halos>
          ))
        : null}
      <Svg width={width} height={LIGHTS_HEIGHT}>
        <Path d={wire} stroke="#15100B" strokeWidth={1} fill="none" opacity={0.85} />
        {hooks.map((x) => (
          <Circle key={x} cx={x} cy={HOOK_Y} r={1.5} fill="#B08A4E" />
        ))}
        {bulbs.map((bulb, index) => (
          <Rect key={`s${index}`} x={bulb.x - 1.3} y={bulb.y - 0.4} width={2.6} height={3} rx={0.6} fill="#2B2219" />
        ))}
        {bulbs.map((bulb, index) => (
          <Ellipse
            key={`b${index}`}
            cx={bulb.x}
            cy={bulb.y + 5.6}
            rx={2.7}
            ry={3.4}
            fill={lit ? colors.bulb : '#B9B39F'}
            opacity={lit ? 1 : 0.4}
          />
        ))}
        {lit
          ? bulbs.map((bulb, index) => (
              <Ellipse key={`c${index}`} cx={bulb.x} cy={bulb.y + 5.2} rx={1.2} ry={1.7} fill="#FFFDF2" opacity={0.9} />
            ))
          : null}
      </Svg>
    </View>
  );
}

type HalosProps = {
  group: number;
  beat: SharedValue<number>;
  width: number;
  children: ReactNode;
};

// One group's glow, breathing a third of a beat apart from the others.
function Halos({ group, beat, width, children }: HalosProps) {
  const glow = useAnimatedStyle(() => ({
    opacity: 0.72 + 0.28 * Math.sin((beat.value + group / GROUPS) * Math.PI * 2),
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, glow]}>
      <Svg width={width} height={LIGHTS_HEIGHT}>
        {children}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: LIGHTS_HEIGHT,
  },
});
