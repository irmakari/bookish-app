import { Pressable, ScrollView, View } from 'react-native';

import { Button, confirm, SectionHeader, showToast, Text } from '@/components/ui';
import { monthNames } from '@/data/readingLog';
import { readingBooks } from '@/features/library/libraryStore';
import { useFinishedPaintings } from '@/features/year/finishedPaintings';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { colors, radii, spacing, themed } from '@/theme';

import { Decor, decorCategoryLabel, decorLabel } from './decor';
import { type DecorCategory, decorCategory, type DecorKind, decorKinds } from './decorKinds';
import { categoryLimit, decorLimit, decorRefusal, type DecorRefusal, MAX_DECOR } from './decorLimits';
import { addDecor, addPainting, placedDecor, resetShelf, useArrangement } from './shelfStore';
import { t } from '@/i18n';
import { tapFeedback } from '@/lib/haptics';
import { track } from '@/lib/track';

// What the tray says when one more of `kind` will not fit, or null if it will.
function fullNote(refusal: DecorRefusal | null, kind: DecorKind): string | null {
  if (refusal === 'kind') return t().shelf.decorFullKind(decorLabel[kind], decorLimit[kind]);
  if (refusal === 'category') {
    const category = decorCategory[kind];
    if (category === 'cats') return t().shelf.decorFullCats;
    return t().shelf.decorFullCategory(decorCategoryLabel[category], categoryLimit[category]);
  }
  if (refusal === 'total') return t().shelf.decorFullTotal(MAX_DECOR);
  if (refusal === 'room') return t().shelf.decorFullRoom;
  return null;
}

// The tray's families, each with its kinds.
const decorGroups = decorKinds.reduce<{ category: DecorCategory; kinds: DecorKind[] }[]>((groups, kind) => {
  const last = groups[groups.length - 1];
  if (last?.category === decorCategory[kind]) last.kinds.push(kind);
  else groups.push({ category: decorCategory[kind], kinds: [kind] });
  return groups;
}, []);

// What the shelf can be dressed with while it is being arranged: the
// ornaments, the paintings the reader earned, and a way back to the start.
// The same tray under the shelf tab and in the exhibition.
export function DecorTray() {
  const entries = useArrangement();
  const finished = useFinishedPaintings();
  const hung = entries.flatMap((entry) => (typeof entry === 'object' && 'painting' in entry ? [entry.painting] : []));
  const placed = placedDecor(entries);

  return (
    <View style={styles.tray}>
      <SectionHeader title={t().shelf.addDecor} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scroller} contentContainerStyle={styles.groups}>
        {decorGroups.map(({ category, kinds }) => {
          const inFamily = placed.filter((each) => decorCategory[each] === category).length;
          return (
            <View key={category} style={styles.group}>
              <Text variant="caption" color="textSecondary">
                {inFamily ? `${decorCategoryLabel[category]} · ${inFamily}/${categoryLimit[category]}` : decorCategoryLabel[category]}
              </Text>
              <View style={styles.groupItems}>
                {kinds.map((kind) => {
                  const count = placed.filter((each) => each === kind).length;
                  const full = fullNote(decorRefusal(placed, kind), kind);
                  return (
                    // A full one still answers a tap, to say why nothing was added.
                    <Pressable
                      key={kind}
                      accessibilityRole="button"
                      accessibilityLabel={t().shelf.addDecorLabel(decorLabel[kind])}
                      accessibilityHint={full ?? undefined}
                      onPress={() => {
                        tapFeedback();
                        const refusal = addDecor(kind);
                        if (!refusal) return;
                        showToast(fullNote(refusal, kind) ?? '');
                        track('decor_limit', { kind, reason: refusal });
                      }}
                      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
                    >
                      <View style={[styles.art, full !== null && styles.full]}>
                        <Decor kind={kind} lit edge={false} />
                      </View>
                      <Text variant="caption" color="textSecondary" style={full !== null && styles.full}>
                        {decorLabel[kind]}
                      </Text>
                      {count ? (
                        <View style={styles.count}>
                          <Text variant="caption" color="textOnAccent">
                            {`${count}/${decorLimit[kind]}`}
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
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
                  if (!addPainting(painting.id)) showToast(t().shelf.paintingNoRoom);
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
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  groups: {
    gap: spacing.lg,
    paddingHorizontal: spacing.screen,
  },
  group: {
    gap: spacing.xs,
  },
  // A family's own row, inside the scroller's padding.
  groupItems: {
    flexDirection: 'row',
    gap: spacing.sm,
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
  full: {
    opacity: 0.4,
  },
  // How many are on the shelf, of how many it holds.
  count: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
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
