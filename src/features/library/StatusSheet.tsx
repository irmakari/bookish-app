import { Pressable, View } from 'react-native';

import { Icon, type IconName, Sheet, Text } from '@/components/ui';
import { type Book, statusLabel } from '@/data/books';
import { tapFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

import { type Entry, setStatus } from './libraryStore';

const options: { status: Entry['status']; icon: IconName; detail: string }[] = [
  { status: 'reading', icon: 'book', detail: 'Ayraç rafta sırtından görünür' },
  { status: 'tbr', icon: 'bookmark', detail: 'Sırada bekleyenler. Uzun beklerse toz tutar' },
  { status: 'read', icon: 'check', detail: 'Bitirdin. Puan verip notlarını saklayabilirsin' },
  { status: 'dnf', icon: 'close', detail: 'Bıraktığın sayfa saklanır, istersen dönersin' },
];

type StatusSheetProps = {
  book: Book | null;
  onClose: () => void;
  // Called after the status is set, with the one picked.
  onPicked?: (status: Entry['status']) => void;
};

// Where a book goes on the shelf: reading, to read, read or set aside.
export function StatusSheet({ book, onClose, onPicked }: StatusSheetProps) {
  const current = book && book.status !== 'none' ? book.status : null;
  return (
    <Sheet
      visible={!!book}
      onClose={onClose}
      title={current ? 'Durumu değiştir' : 'Rafına nasıl eklensin?'}
      subtitle={book?.title}
    >
      <View style={styles.list}>
        {options.map((option) => {
          const selected = current === option.status;
          return (
            <Pressable
              key={option.status}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                if (!book) return;
                tapFeedback();
                setStatus(book.id, option.status);
                onPicked?.(option.status);
                onClose();
              }}
              style={({ pressed }) => [styles.row, selected && styles.selected, pressed && styles.pressed]}
            >
              <View style={[styles.icon, selected && styles.iconSelected]}>
                <Icon name={option.icon} size={18} color={selected ? 'textOnAccent' : 'text'} />
              </View>
              <View style={styles.text}>
                <Text variant="bodyStrong">{statusLabel[option.status]}</Text>
                <Text variant="small" color="textSecondary">
                  {option.detail}
                </Text>
              </View>
              {selected ? <Icon name="check" size={18} color="accent" strokeWidth={2} /> : null}
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}

const styles = themed(() => ({
  list: {
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  selected: {
    backgroundColor: colors.surfacePressed,
  },
  pressed: {
    backgroundColor: colors.surfacePressed,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSelected: {
    backgroundColor: colors.accent,
  },
  text: {
    flex: 1,
    gap: 2,
  },
}));
