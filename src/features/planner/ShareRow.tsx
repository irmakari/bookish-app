import { Switch, View } from 'react-native';

import { ListGroup, ListRow, Text } from '@/components/ui';
import { colors, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// The switch that puts a planner's intro page in the feed. Off, and unusable,
// until there is an intro page; on, with a word about what the page shows.
export function ShareRow({ value, canShare, onChange }: { value: boolean; canShare: boolean; onChange: (value: boolean) => void }) {
  const s = t().planner;
  return (
    <View style={styles.wrap}>
      <ListGroup>
        <ListRow
          title={s.share}
          subtitle={canShare ? s.shareBody : s.shareNeedsIntro}
          trailing={
            <Switch
              accessibilityLabel={s.share}
              accessibilityHint={canShare ? s.shareBody : s.shareNeedsIntro}
              value={value && canShare}
              disabled={!canShare}
              onValueChange={onChange}
              trackColor={{ true: colors.accent, false: colors.border }}
              thumbColor={colors.surface}
              ios_backgroundColor={colors.border}
            />
          }
        />
      </ListGroup>
      {value && canShare ? (
        <Text variant="caption" color="textMuted">
          {s.privacyNote}
        </Text>
      ) : null}
    </View>
  );
}

const styles = themed(() => ({
  wrap: {
    gap: spacing.sm,
  },
}));
