import { View } from 'react-native';

import { Chip, Text } from '@/components/ui';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Who can join a club: only readers with its code, or anyone from the
// clubs tab. Either way only members see what is said in it.
export function AccessPicker({ open, onChange }: { open: boolean; onChange: (open: boolean) => void }) {
  return (
    <View style={styles.root}>
      <View style={styles.chips}>
        <Chip label={t().club.inviteOnly} selected={!open} onPress={() => onChange(false)} />
        <Chip label={t().club.openToAll} selected={open} onPress={() => onChange(true)} />
      </View>
      <Text variant="small" color="textSecondary">
        {open ? t().club.openToAllNote : t().club.inviteOnlyNote}
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
