import { Pressable, View } from 'react-native';

import { tapFeedback } from '@/lib/haptics';
import { spacing } from '@/theme';

import { Icon } from './Icon';
import { t } from '@/i18n';

type StarRatingProps = {
  value: number | undefined;
  // Leave out to show the stars without letting them be changed.
  onChange?: (value: number | undefined) => void;
  size?: number;
};

// Five stars. Tapping the star already picked clears the rating.
export function StarRating({ value = 0, onChange, size = 28 }: StarRatingProps) {
  return (
    <View style={{ flexDirection: 'row', gap: size > 20 ? spacing.xs : 2 }} accessibilityRole="adjustable">
      {Array.from({ length: 5 }, (_, index) => {
        const star = index + 1;
        const filled = star <= value;
        if (!onChange) return <Icon key={star} name="star" size={size} filled={filled} color="accent" />;
        return (
          <Pressable
            key={star}
            accessibilityRole="button"
            accessibilityLabel={t().common.stars(star)}
            accessibilityState={{ selected: filled }}
            hitSlop={4}
            onPress={() => {
              tapFeedback();
              onChange(value === star ? undefined : star);
            }}
          >
            <Icon name="star" size={size} filled={filled} color={filled ? 'accent' : 'borderStrong'} strokeWidth={1.25} />
          </Pressable>
        );
      })}
    </View>
  );
}
