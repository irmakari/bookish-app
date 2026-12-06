import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button, showToast, Text } from '@/components/ui';
import { successFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

import { readGoodreads, runImport, summarise } from './goodreads';
import { t } from '@/i18n';

type Summary = ReturnType<typeof summarise>;
type Step =
  | { kind: 'start' }
  | { kind: 'reading' }
  | { kind: 'preview'; summary: Summary }
  | { kind: 'importing'; done: number; total: number }
  | { kind: 'finished'; added: number };

// Picks the exported file and returns its text, or null if none was picked.
// The picker is loaded only when asked for, so an app built before it was
// added still opens Settings and just says it needs updating.
async function pickCsv(): Promise<string | null> {
  let picker: typeof import('expo-document-picker');
  try {
    picker = await import('expo-document-picker');
  } catch {
    throw new Error('update');
  }
  const result = await picker.getDocumentAsync({
    type: ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  if (asset.file) return asset.file.text();
  const response = await fetch(asset.uri);
  return response.text();
}

// The Goodreads import, inside its sheet: how to get the file, what is in
// it, then the books going onto the shelf.
export function GoodreadsImport({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<Step>({ kind: 'start' });

  const choose = async () => {
    setStep({ kind: 'reading' });
    try {
      const text = await pickCsv();
      if (text === null) return setStep({ kind: 'start' });
      const rows = readGoodreads(text);
      if (!rows) {
        showToast(t().goodreads.notGoodreads);
        return setStep({ kind: 'start' });
      }
      setStep({ kind: 'preview', summary: summarise(rows) });
    } catch (error) {
      showToast(
        (error as Error).message === 'update'
          ? t().goodreads.needsUpdate
          : t().goodreads.unreadable,
      );
      setStep({ kind: 'start' });
    }
  };

  const start = async (summary: Summary) => {
    const total = summary.rows.length;
    setStep({ kind: 'importing', done: 0, total });
    // Carries on even if the sheet is closed; the toast says when it is done.
    const added = await runImport(summary.rows, (done) => setStep({ kind: 'importing', done, total }));
    successFeedback();
    showToast(added ? t().goodreads.addedToast(added) : t().goodreads.nothingNew);
    setStep({ kind: 'finished', added });
  };

  switch (step.kind) {
    case 'start':
    case 'reading':
      return (
        <>
          <View style={styles.steps}>
            <Text color="textSecondary">{t().goodreads.step1}</Text>
            <Text color="textSecondary">{t().goodreads.step2}</Text>
            <Text color="textSecondary">{t().goodreads.step3}</Text>
          </View>
          <Text variant="small" color="textMuted">
            {t().goodreads.whatComes}
          </Text>
          <Button label={t().goodreads.chooseFile} loading={step.kind === 'reading'} onPress={choose} />
        </>
      );

    case 'preview': {
      const { summary } = step;
      const parts = [
        summary.read ? t().goodreads.read(summary.read) : '',
        summary.reading ? t().goodreads.reading(summary.reading) : '',
        summary.tbr ? t().goodreads.tbr(summary.tbr) : '',
        summary.dnf ? t().goodreads.dnf(summary.dnf) : '',
      ].filter(Boolean);
      return (
        <>
          <View style={styles.summary}>
            <Text variant="display">{summary.rows.length}</Text>
            <Text variant="bodyStrong">{t().goodreads.foundLabel(summary.rows.length)}</Text>
            {parts.length ? (
              <Text variant="small" color="textSecondary" align="center">
                {parts.join(' · ')}
              </Text>
            ) : null}
          </View>
          {summary.already ? (
            <Text variant="small" color="textMuted">
              {t().goodreads.already(summary.already)}
            </Text>
          ) : null}
          {summary.undated ? (
            <Text variant="small" color="textMuted">
              {t().goodreads.undated(summary.undated)}
            </Text>
          ) : null}
          {summary.rows.length ? (
            <Button label={t().goodreads.addAll(summary.rows.length)} onPress={() => start(summary)} />
          ) : null}
          <Button variant="quiet" label={t().common.cancel} onPress={onClose} />
        </>
      );
    }

    case 'importing':
      return (
        <>
          <View style={styles.summary}>
            <ActivityIndicator color={colors.accent} />
            <Text variant="bodyStrong">
              {t().goodreads.preparing(step.done, step.total)}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round((step.done / Math.max(1, step.total)) * 100)}%` }]} />
            </View>
          </View>
          <Text variant="small" color="textMuted" align="center">
            {t().goodreads.keepsGoing}
          </Text>
        </>
      );

    case 'finished':
      return (
        <>
          <View style={styles.summary}>
            <Text variant="display">{step.added}</Text>
            <Text variant="bodyStrong">{t().goodreads.addedLabel(step.added)}</Text>
          </View>
          <Button label={t().common.ok} onPress={onClose} />
        </>
      );
  }
}

const styles = themed(() => ({
  steps: {
    gap: spacing.xs,
  },
  summary: {
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  track: {
    alignSelf: 'stretch',
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  fill: {
    height: 6,
    backgroundColor: colors.accent,
  },
}));
