import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, Pressable, ScrollView, View } from 'react-native';

import { Icon, SectionHeader, Text } from '@/components/ui';
import { everyFinish } from '@/data/stats';
import { useLibrary } from '@/features/library/libraryStore';
import { radii, spacing, themed } from '@/theme';

import { Stamp } from './Stamp';

const STAMP = 96;
const GAP = spacing.md;
const STEP = STAMP + GAP;
// The finished books as stamps in a row, newest first, sliding sideways a
// stamp at a time. The whole collection, in order, is a tap away.
export function StampShelf() {
  useLibrary();
  const finished = everyFinish().reverse();
  const scroller = useRef<ScrollView>(null);
  const [offset, setOffset] = useState(0);
  const [visible, setVisible] = useState(0);
  const contentWidth = finished.length * STEP - GAP + spacing.screen * 2;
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
    // The first stamp lines up with the page's text.
    paddingHorizontal: spacing.screen,
    alignItems: 'flex-end',
  },
}));
