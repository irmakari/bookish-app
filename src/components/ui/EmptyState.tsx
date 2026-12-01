import { type StyleProp, View, type ViewStyle } from 'react-native';

import { spacing, themed } from '@/theme';

import { Button } from './Button';
import { Text } from './Text';

type EmptyStateProps = {
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
};

// What a page or section says when there is nothing to show yet, or when
// what was asked for is gone. Centred, one title, one line, one way forward.
export function EmptyState({ title, body, action, style }: EmptyStateProps) {
  return (
    <View style={[styles.root, style]}>
      <View style={styles.text}>
        <Text variant="heading" align="center">
          {title}
        </Text>
        {body ? (
          <Text color="textSecondary" align="center">
            {body}
          </Text>
        ) : null}
      </View>
      {action ? <Button label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.lg,
    paddingVertical: spacing.xl,
  },
  text: {
    gap: spacing.sm,
  },
}));
