import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { Button, showToast, Text } from '@/components/ui';
import { successFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

import { readGoodreads, runImport, summarise } from './goodreads';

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
        showToast('Bu bir Goodreads dışa aktarma dosyası gibi görünmüyor');
        return setStep({ kind: 'start' });
      }
      setStep({ kind: 'preview', summary: summarise(rows) });
    } catch (error) {
      showToast(
        (error as Error).message === 'update'
          ? 'İçe aktarma için uygulamanın güncel sürümü gerekiyor'
          : 'Dosya okunamadı. Tekrar dener misin?',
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
    showToast(added ? `${added} kitap rafına eklendi` : 'Yeni kitap yoktu, rafın aynı kaldı');
    setStep({ kind: 'finished', added });
  };

  switch (step.kind) {
    case 'start':
    case 'reading':
      return (
        <>
          <View style={styles.steps}>
            <Text color="textSecondary">1. Bilgisayardan goodreads.com’a gir.</Text>
            <Text color="textSecondary">2. My Books → Import and export → Export Library’ye bas.</Text>
            <Text color="textSecondary">3. Hazır olunca indirilen CSV dosyasını buradan seç.</Text>
          </View>
          <Text variant="small" color="textMuted">
            Kitapların rafına; puanların, okuma tarihlerin ve “okudum / okuyorum / okuyacağım” rafların olduğu gibi gelir.
            Rafında zaten olan kitaplar atlanır.
          </Text>
          <Button label="CSV dosyası seç" loading={step.kind === 'reading'} onPress={choose} />
        </>
      );

    case 'preview': {
      const { summary } = step;
      const parts = [
        summary.read ? `${summary.read} okudum` : '',
        summary.reading ? `${summary.reading} okuyorum` : '',
        summary.tbr ? `${summary.tbr} okuyacağım` : '',
        summary.dnf ? `${summary.dnf} yarım bıraktım` : '',
      ].filter(Boolean);
      return (
        <>
          <View style={styles.summary}>
            <Text variant="display">{summary.rows.length}</Text>
            <Text variant="bodyStrong">yeni kitap bulundu</Text>
            {parts.length ? (
              <Text variant="small" color="textSecondary" align="center">
                {parts.join(' · ')}
              </Text>
            ) : null}
          </View>
          {summary.already ? (
            <Text variant="small" color="textMuted">
              {summary.already} kitap zaten rafında, onlar olduğu gibi kalır.
            </Text>
          ) : null}
          {summary.undated ? (
            <Text variant="small" color="textMuted">
              {summary.undated} okunmuş kitabın tarihi yok. Rafına gelir ama yıllık sayılarına girmez; tarihini kitabın
              sayfasından ekleyebilirsin.
            </Text>
          ) : null}
          {summary.rows.length ? (
            <Button label={`${summary.rows.length} kitabı rafıma ekle`} onPress={() => start(summary)} />
          ) : null}
          <Button variant="quiet" label="Vazgeç" onPress={onClose} />
        </>
      );
    }

    case 'importing':
      return (
        <>
          <View style={styles.summary}>
            <ActivityIndicator color={colors.accent} />
            <Text variant="bodyStrong">
              Kitaplar hazırlanıyor · {step.done} / {step.total}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.round((step.done / Math.max(1, step.total)) * 100)}%` }]} />
            </View>
          </View>
          <Text variant="small" color="textMuted" align="center">
            Kapakları bulmak biraz sürebilir. Bu pencereyi kapatsan da içe aktarma devam eder.
          </Text>
        </>
      );

    case 'finished':
      return (
        <>
          <View style={styles.summary}>
            <Text variant="display">{step.added}</Text>
            <Text variant="bodyStrong">kitap rafına eklendi</Text>
          </View>
          <Button label="Tamam" onPress={onClose} />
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
