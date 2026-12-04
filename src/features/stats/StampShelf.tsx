import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, View } from 'react-native';

import { Icon, SectionHeader, Text } from '@/components/ui';
import { everyFinish } from '@/data/stats';
import { useLibrary } from '@/features/library/libraryStore';
import { colors, radii, spacing, themed, withAlpha } from '@/theme';

import { Stamp } from './Stamp';

const STAMP = 96;
const GAP = spacing.md;
const STEP = STAMP + GAP;
// The ledge's height; the stamps stand with their feet in its back half.
const LEDGE = 28;
// The glass is baby blue in every theme: it is part of the picture.
const LEDGE_BLUE = '#9CCBEB';
// How far in from the ledge's ends the first and last stamps stand.
const INSET = spacing.sm;

// The finished books as stamps standing on a glass ledge, newest first,
// sliding sideways a stamp at a time. The whole collection, in order, is a
// tap away.
export function StampShelf() {
  useLibrary();
  const finished = everyFinish().reverse();
  const scroller = useRef<ScrollView>(null);
  const [offset, setOffset] = useState(0);
  const [visible, setVisible] = useState(0);
  const contentWidth = finished.length * STEP - GAP + (spacing.screen + INSET) * 2;
  const atStart = offset <= 1;
  const atEnd = offset + visible >= contentWidth - 1;

  const page = (by: -1 | 1) => {
    // A screenful of stamps, minus one so the next page starts where this ended.
    const stamps = Math.max(1, Math.floor(visible / STEP) - 1);
    scroller.current?.scrollTo({
      x: Math.max(0, offset + by * stamps * STEP),
      animated: true,
    });
  };
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => setOffset(event.nativeEvent.contentOffset.x);
  const pages = finished.reduce((sum, finish) => sum + finish.book.pages, 0);

  return (
    <View style={styles.root}>
      <SectionHeader
        title="Pul koleksiyonun"
        subtitle={
          finished.length
            ? `${finished.length} kitap, toplam ${pages.toLocaleString('tr-TR')} sayfa`
            : 'Bitirdiğin her kitap bir pul olur'
        }
        action={finished.length ? { label: 'Tümü', onPress: () => router.push('/stamps') } : undefined}
        trailing={
          finished.length > 2 ? (
            <View style={styles.arrows}>
              <Arrow icon="chevronLeft" label="Önceki pullar" disabled={atStart} onPress={() => page(-1)} />
              <Arrow icon="chevronRight" label="Sonraki pullar" disabled={atEnd} onPress={() => page(1)} />
            </View>
          ) : undefined
        }
      />

      {finished.length ? (
        <View>
          <ScrollView
            ref={scroller}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={STEP}
            decelerationRate="fast"
            onScroll={onScroll}
            scrollEventThrottle={16}
            onLayout={(event) => setVisible(event.nativeEvent.layout.width)}
            style={styles.scroller}
            contentContainerStyle={styles.content}
          >
            {finished.map((finish) => (
              <Stamp key={finish.book.id} finish={finish} width={STAMP} />
            ))}
          </ScrollView>
          {/* The glass ledge stays put on the page; the stamps slide along
            behind it, their feet showing through. */}
          <View style={styles.ledge} pointerEvents="none">
            <View style={styles.ledgeShine} />
          </View>
        </View>
      ) : (
        <Text variant="small" color="textSecondary">
          İlk kitabını bitirdiğinde kapağı buraya pul olarak yapışır.
        </Text>
      )}
    </View>
  );
}

function Arrow({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'chevronLeft' | 'chevronRight';
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={spacing.xs}
      style={({ pressed }) => [styles.arrow, disabled && styles.arrowOff, pressed && styles.pressed]}
    >
      <Icon name={icon} size={16} color="text" strokeWidth={2} />
    </Pressable>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.lg,
  },
  arrows: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  arrow: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowOff: {
    opacity: 0.25,
  },
  pressed: {
    opacity: 0.5,
  },
  scroller: {
    flexGrow: 0,
    marginHorizontal: -spacing.screen,
  },
  content: {
    gap: GAP,
    // The ledge starts on the page's own left edge; the stamps a little in.
    paddingHorizontal: spacing.screen + INSET,
    // The stamps' feet stand in the back half of the ledge.
    paddingBottom: LEDGE / 2,
    alignItems: 'flex-end',
  },
  ledge: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: LEDGE,
    borderRadius: 6,
    backgroundColor: withAlpha(LEDGE_BLUE, 0.55),
    overflow: 'hidden',
  },
  // The lit top face of the glass.
  ledgeShine: {
    height: 6,
    backgroundColor: withAlpha(colors.surface, 0.45),
  },
}));
