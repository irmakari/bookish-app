import type { ReactNode } from 'react';
import { Card, PageHeader, Screen, Text } from '@/components/ui';
import { spacing, themed } from '@/theme';

type TabPlaceholderProps = {
  eyebrow: string;
  title: string;
  // What this tab will hold, one line each, until it is built.
  plan: string[];
  children?: ReactNode;
};

export function TabPlaceholder({ eyebrow, title, plan, children }: TabPlaceholderProps) {
  return (
    <Screen scroll contentStyle={styles.content}>
      <PageHeader eyebrow={eyebrow} title={title} />
      {children}
      <Card style={styles.card}>
        <Text variant="eyebrow" color="textSecondary">
          Yakında burada
        </Text>
        {plan.map((line) => (
          <Text key={line} color="textSecondary">
            · {line}
          </Text>
        ))}
      </Card>
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  card: {
    gap: spacing.sm,
  },
}));
