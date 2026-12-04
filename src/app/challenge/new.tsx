import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BackButton, Button, Chip, ListGroup, ListRow, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import { type ChallengeKind, createChallenge, kindLabel, unitLabel } from '@/features/challenges/challengeStore';
import { dayLabel } from '@/features/library/DayPicker';
import { todayIso } from '@/lib/dates';
import { successFeedback } from '@/lib/haptics';
import { useConfirmLeave } from '@/lib/navigation';
import { spacing, themed } from '@/theme';

const kinds: { kind: ChallengeKind; detail: string; example: string; start: number }[] = [
  { kind: 'books', detail: 'Bu sürede bitirdiğin kitaplar', example: 'Aralık’ta 4 kitap', start: 4 },
  { kind: 'pages', detail: 'Bu sürede okuduğun sayfalar', example: 'Bu hafta 500 sayfa', start: 500 },
  { kind: 'days', detail: 'Okuduğun günler: mumun yandığı günler', example: '30 günün 20’sinde oku', start: 20 },
  {
    kind: 'picked',
    detail: 'Hangi kitapların sayılacağını sen işaretlersin, ör. klasikler',
    example: 'Yıl sonuna kadar 5 klasik',
    start: 5,
  },
];

type Period = 'week' | 'month' | 'thirty' | 'year';
const periods: { period: Period; label: string }[] = [
  { period: 'week', label: 'Bu hafta' },
  { period: 'month', label: 'Bu ay' },
  { period: 'thirty', label: '30 gün' },
  { period: 'year', label: 'Yıl sonuna kadar' },
];

const ymd = (date: Date) => date.toISOString().slice(0, 10);

// The first and last day a period covers, counted from today.
function rangeOf(period: Period, today: string): { startsOn: string; endsOn: string } {
  const [y, m, d] = today.split('-').map(Number);
  const now = new Date(Date.UTC(y, m - 1, d));
  switch (period) {
    case 'week': {
      // To Sunday; the week starts on Monday here.
      const toSunday = (7 - now.getUTCDay()) % 7;
      return { startsOn: today, endsOn: ymd(new Date(Date.UTC(y, m - 1, d + toSunday))) };
    }
    case 'month':
      return { startsOn: ymd(new Date(Date.UTC(y, m - 1, 1))), endsOn: ymd(new Date(Date.UTC(y, m, 0))) };
    case 'thirty':
      return { startsOn: today, endsOn: ymd(new Date(Date.UTC(y, m - 1, d + 29))) };
    case 'year':
      return { startsOn: today, endsOn: `${y}-12-31` };
  }
}

function daysIn(range: { startsOn: string; endsOn: string }): number {
  return Math.round((Date.parse(range.endsOn) - Date.parse(range.startsOn)) / 86400000) + 1;
}

export default function NewChallengeScreen() {
  const [kind, setKind] = useState<ChallengeKind>('books');
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState(String(kinds[0].start));
  const [period, setPeriod] = useState<Period>('month');
  const [saving, setSaving] = useState(false);

  const range = rangeOf(period, todayIso());
  const days = daysIn(range);
  const amount = Number(target);
  const max = kind === 'days' ? days : kind === 'pages' ? 100000 : 1000;
  const problem =
    target === '' || !Number.isInteger(amount) || amount < 1
      ? 'Bir sayı yaz'
      : amount > max
        ? kind === 'days'
          ? `Bu sürede ${days} gün var`
          : `En çok ${max.toLocaleString('tr-TR')}`
        : null;
  const ready = title.trim().length > 0 && !problem;
  const example = kinds.find((each) => each.kind === kind)?.example ?? '';

  const allowLeave = useConfirmLeave(title.trim().length > 0, {
    title: 'Meydan okuma başlamadı',
    message: 'Yazdıkların silinecek.',
    confirmLabel: 'Çık',
  });

  const pickKind = (next: ChallengeKind) => {
    setKind(next);
    setTarget(String(kinds.find((each) => each.kind === next)?.start ?? 1));
  };

  const save = async () => {
    if (!ready) return;
    setSaving(true);
    try {
      const id = await createChallenge({ title, kind, target: amount, ...range });
      successFeedback();
      allowLeave();
      router.replace({ pathname: '/challenge/[id]', params: { id } });
    } catch (error) {
      console.warn('Challenge not made', (error as Error).message);
      showToast('Meydan okuma başlatılamadı. İnternetini kontrol et.');
      setSaving(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow="Kendine ya da arkadaşlarına" title="Meydan okuma" />

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          Ne sayılsın?
        </Text>
        <ListGroup>
          {kinds.map((each) => (
            <ListRow
              key={each.kind}
              title={kindLabel[each.kind]}
              subtitle={each.detail}
              selected={kind === each.kind}
              onPress={() => pickKind(each.kind)}
            />
          ))}
        </ListGroup>
      </View>

      <View style={styles.section}>
        <Text variant="label" color="textSecondary">
          Ne zamana kadar?
        </Text>
        <View style={styles.chips}>
          {periods.map((each) => (
            <Chip key={each.period} label={each.label} selected={period === each.period} onPress={() => setPeriod(each.period)} />
          ))}
        </View>
        <Text variant="small" color="textSecondary">
          {dayLabel(range.startsOn)} – {dayLabel(range.endsOn)} · {days} gün. Yalnızca bu günlerde okudukların sayılır.
        </Text>
      </View>

      <TextField
        label={`Hedef (${unitLabel[kind]})`}
        value={target}
        onChangeText={(value) => setTarget(value.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        maxLength={6}
        hint={problem ?? undefined}
        error={!!problem && target !== ''}
      />

      <TextField label="Adı" value={title} onChangeText={setTitle} placeholder={example} maxLength={60} />

      <Button label="Başlat" onPress={save} loading={saving} disabled={!ready || saving} />
      <Text variant="small" color="textSecondary" align="center">
        Başlattıktan sonra istersen davet kodunu paylaşırsın. Katılanlar birbirinin yalnızca sayısını görür; hangi
        kitabı ya da hangi gün okuduğunu görmez.
      </Text>
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  header: {
    marginTop: -spacing.md,
  },
  section: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
}));
