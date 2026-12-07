import { Pressable, View } from 'react-native';

import { Sheet, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import { originalSpine, setSpine } from '@/features/library/libraryStore';
import { BookSpine } from '@/features/shelf/BookSpine';
import { tapFeedback } from '@/lib/haptics';
import { colors, spacing, themed } from '@/theme';
import { t } from '@/i18n';

import { spineColours } from './spineColours';

// A new colour for the spine of the reader's copy, shown on the spine
// beside it as soon as it is picked. The book's own colour comes first, to
// go back to.
export function SpineSheet({ book, visible, onClose }: { book: Book; visible: boolean; onClose: () => void }) {
  const original = originalSpine(book.id);
  const choices = [...new Set([...(original ? [original] : []), book.spine, ...spineColours])];
  const height = book.format === 'pocket' ? 110 : book.format === 'tall' ? 144 : 128;

  return (
    <Sheet visible={visible} onClose={onClose} title={t().book.spineTitle}>
      <View style={styles.row}>
        <BookSpine book={book} height={height} borrowed inert />
        <View style={styles.side}>
          <View style={styles.swatches}>
            {choices.map((colour) => (
              <Pressable
                key={colour}
                accessibilityRole="button"
                accessibilityLabel={colour === original ? t().book.spineOriginal : t().book.spineTitle}
                accessibilityState={{ selected: book.spine === colour }}
                onPress={() => {
                  tapFeedback();
                  setSpine(book.id, colour);
                }}
                hitSlop={4}
                style={[styles.swatch, { backgroundColor: colour }, book.spine === colour && styles.swatchOn]}
              />
            ))}
          </View>
          {original ? (
            <Text variant="caption" color="textMuted">
              {t().book.spineFirst}
            </Text>
          ) : null}
        </View>
      </View>
    </Sheet>
  );
}

const styles = themed(() => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    paddingBottom: spacing.lg,
  },
  side: {
    flex: 1,
    gap: spacing.md,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  swatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  swatchOn: {
    borderWidth: 3,
    borderColor: colors.text,
  },
}));
