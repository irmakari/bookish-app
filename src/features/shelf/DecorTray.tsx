import { Pressable, ScrollView, View } from 'react-native';

import { Button, confirm, SectionHeader, Text } from '@/components/ui';
import { monthNames } from '@/data/readingLog';
import { readingBooks } from '@/features/library/libraryStore';
import { useFinishedPaintings } from '@/features/year/finishedPaintings';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { colors, radii, spacing, themed } from '@/theme';

import { Decor, type DecorKind, decorLabel } from './decor';
import { addDecor, addPainting, resetShelf, useArrangement } from './shelfStore';
import { t } from '@/i18n';
import { tapFeedback } from '@/lib/haptics';

export const decorKinds: DecorKind[] = [
  'plant',
  'candle',
  'cat',
  'tabby',
  'ginger',
  'blackcat',
  'tuxedo',
  'coffee',
  'ivy',
  'globe',
  'hourglass',
  'inkwell',
  'glasses',
  'snowglobe',
  'nazar',
  'mug',
  'frame',
];

// What the shelf can be dressed with while it is being arranged: the
// ornaments, the paintings the reader earned, and a way back to the start.
// The same tray under the shelf tab and in the exhibition.
export function DecorTray() {
  const entries = useArrangement();
  const finished = useFinishedPaintings();
  const hung = entries.flatMap((entry) => (typeof entry === 'object' && 'painting' in entry ? [entry.painting] : []));

  return (
    <View style={styles.tray}>
      <SectionHeader title={t().shelf.addDecor} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroller} contentContainerStyle={styles.items}>
        {decorKinds.map((kind) => (
          <Pressable
            key={kind}
            accessibilityRole="button"
            accessibilityLabel={t().shelf.addDecorLabel(decorLabel[kind])}
            onPress={() => {
              tapFeedback();
              addDecor(kind);
            }}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <View style={styles.art}>
              <Decor kind={kind} lit edge={false} />
            </View>
            <Text variant="caption" color="textSecondary">
              {decorLabel[kind]}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {/* Paintings are earned, not picked: a month read every day gives
          its own to stand on the shelf. */}
      <SectionHeader title={t().shelf.myPaintings} />
      {finished.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroller} contentContainerStyle={styles.items}>
          {finished.map(({ painting, year, month }) => {
            const onShelf = hung.includes(painting.id);
            return (
              <Pressable
                key={painting.id}
                accessibilityRole="button"
                accessibilityLabel={t().shelf.putPainting(painting.title)}
                accessibilityState={{ disabled: onShelf }}
                disabled={onShelf}
                onPress={() => {
                  tapFeedback();
                  addPainting(painting.id);
                }}
                style={({ pressed }) => [styles.item, pressed && styles.pressed, onShelf && styles.onShelf]}
              >
                <View style={styles.painting}>
                  <PaintingCanvas painting={painting} days={31} painted={31} width={58} small label="" />
                </View>
                <Text variant="caption" color="textSecondary">
                  {onShelf ? t().inventory.onShelfShort : `${monthNames[month]} ${year}`}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <Text variant="small" color="textSecondary">
          {t().shelf.noPaintings}
        </Text>
      )}
      <Button
        variant="quiet"
        label={t().shelf.resetLayout}
        onPress={async () => {
          // Decorations, order and hung paintings all go at once, so ask first.
          const sure = await confirm(t().shelf.resetTitle, t().shelf.resetBody, t().shelf.resetAction);
          if (sure) resetShelf(readingBooks().map((book) => book.id));
        }}
      />
    </View>
  );
}

const styles = themed(() => ({
  tray: {
    gap: spacing.md,
  },
  scroller: {
    // A horizontal scroller would otherwise stretch to fill the page's height.
    flexGrow: 0,
    marginHorizontal: -spacing.screen,
    marginBottom: -spacing.sm,
  },
  items: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  item: {
    width: 96,
    height: 128,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingBottom: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  painting: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  onShelf: {
    opacity: 0.45,
  },
  art: {
    flex: 1,
    justifyContent: 'flex-end',
    transform: [{ scale: 0.85 }],
  },
  pressed: {
    backgroundColor: colors.surfacePressed,
  },
}));
