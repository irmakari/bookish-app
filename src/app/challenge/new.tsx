import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, Card, Chip, Icon, ListGroup, ListRow, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import { monthNames } from '@/data/readingLog';
import { FriendPicker, useChallengeFriends } from '@/features/challenges/FriendPicker';
import { type ChallengeKind, createChallenge, inviteFriends, kindLabel, unitLabel } from '@/features/challenges/challengeStore';
import { dayLabel } from '@/features/library/DayPicker';
import { todayIso } from '@/lib/dates';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { inWord } from '@/lib/turkish';
import { colors, radii, spacing, themed } from '@/theme';

// A new challenge, one question at a time: who with, what counts, until
// when and how many, and last what it is called, with names to pick from.

const kinds: { kind: ChallengeKind; detail: string; example: string }[] = [
  { kind: 'books', detail: 'Bu sürede bitirdiğin kitaplar', example: 'Aralık’ta 4 kitap' },
  { kind: 'pages', detail: 'Bu sürede okuduğun sayfalar', example: 'Bu hafta 500 sayfa' },
  { kind: 'days', detail: 'Okuduğun günler: mumun yandığı günler', example: '30 günün 20 gününde oku' },
  { kind: 'picked', detail: 'Hangi kitapların sayılacağını sen işaretlersin', example: 'Yıl sonuna kadar 5 klasik' },
];

type Period = 'week' | 'month' | 'thirty' | 'year';
const periods: { period: Period; label: string }[] = [
  { period: 'week', label: 'Bu hafta' },
  { period: 'month', label: 'Bu ay' },
  { period: 'thirty', label: '30 gün' },
  { period: 'year', label: 'Yıl sonuna kadar' },
];

type Step = 'who' | 'what' | 'when' | 'name';
const steps: Step[] = ['who', 'what', 'when', 'name'];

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

// Three targets to choose from for the days there are: easy, steady, bold.
function levels(kind: ChallengeKind, days: number): { label: string; value: number }[] {
  const base =
    kind === 'books'
      ? Math.max(1, Math.round(days / 7))
      : kind === 'pages'
        ? Math.max(50, Math.round((days * 25) / 50) * 50)
        : kind === 'days'
          ? Math.max(1, Math.round(days * 0.7))
          : Math.max(1, Math.round(days / 10));
  const shape = (value: number) => {
    const whole = kind === 'pages' ? Math.max(50, Math.round(value / 50) * 50) : Math.max(1, Math.round(value));
    return kind === 'days' ? Math.min(days, whole) : whole;
  };
  const all = [
    { label: 'Rahat', value: shape(base * 0.5) },
    { label: 'Dengeli', value: shape(base) },
    { label: 'İddialı', value: shape(base * 1.5) },
  ];
  return all.filter((level, index) => all.findIndex((each) => each.value === level.value) === index);
}

// Names to pick from, made from what was chosen.
function nameIdeas(kind: ChallengeKind, period: Period, target: number, days: number, startsOn: string, friendNames: string[]): string[] {
  const unit = unitLabel[kind];
  const month = monthNames[Number(startsOn.slice(5, 7)) - 1];
  const amount = target.toLocaleString('tr-TR');
  const dated =
    kind === 'days'
      ? period === 'month'
        ? `${inWord(month)} ${amount} gün oku`
        : period === 'week'
          ? `Bu hafta ${amount} gün oku`
          : `${days} günün ${amount} gününde oku`
      : period === 'month'
        ? `${inWord(month)} ${amount} ${unit}`
        : period === 'week'
          ? `Bu hafta ${amount} ${unit}`
          : period === 'thirty'
            ? `30 günde ${amount} ${unit}`
            : `Yıl sonuna kadar ${amount} ${unit}`;

  const monthIndex = Number(startsOn.slice(5, 7)) - 1;
  const season = monthIndex <= 1 || monthIndex === 11 ? 'Kış' : monthIndex <= 4 ? 'Bahar' : monthIndex <= 7 ? 'Yaz' : 'Güz';
  const flavour: Record<ChallengeKind, string[]> = {
    books: [`${season} okumaları`, 'Kitap maratonu'],
    pages: ['Sayfa avı', 'Sayfa sayfa'],
    days: ['Mum sönmesin', 'Her gün biraz'],
    picked: ['Klasikler', 'Yarım kalanlar', 'Raftakileri bitiriyorum'],
  };
  const together =
    friendNames.length === 1
      ? [`${friendNames[0]} ile ${kind === 'days' ? 'okuma günleri' : 'kitap yarışı'}`]
      : friendNames.length > 1
        ? ['Okuma ekibi']
        : [];
  return [...new Set([dated, ...together, ...flavour[kind]])].filter((idea) => idea.length <= 60);
}

export default function NewChallengeScreen() {
  const friends = useChallengeFriends();
  const [step, setStep] = useState<Step>('who');
  const [withFriends, setWithFriends] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [kind, setKind] = useState<ChallengeKind | null>(null);
  const [period, setPeriod] = useState<Period>('month');
  const [target, setTarget] = useState('');
  const [title, setTitle] = useState('');
  // Whether the name came from an idea, so it can follow later changes.
  const [fromIdea, setFromIdea] = useState(false);
  const [saving, setSaving] = useState(false);

  const index = steps.indexOf(step);
  const range = rangeOf(period, todayIso());
  const days = daysIn(range);
  const amount = Number(target);
  const unit = kind ? unitLabel[kind] : '';
  const max = kind === 'days' ? days : kind === 'pages' ? 100000 : 1000;
  const problem =
    target === '' || !Number.isInteger(amount) || amount < 1
      ? 'Bir sayı seç ya da yaz'
      : amount > max
        ? kind === 'days'
          ? `Bu sürede ${days} gün var`
          : `En çok ${max.toLocaleString('tr-TR')}`
        : null;
  const invited = withFriends ? friends.filter((friend) => chosen.includes(friend.id)) : [];
  const firstNames = invited.map((friend) => friend.name.split(' ')[0]);
  const ideas = kind ? nameIdeas(kind, period, amount, days, range.startsOn, firstNames) : [];

  // A picked idea that no longer fits ("Aralık’ta 4 kitap" after the
  // target became 6) is dropped rather than left wrong.
  const name = fromIdea && !ideas.includes(title) ? '' : title;

  const allowLeave = useConfirmLeave(index > 0 || chosen.length > 0, {
    title: 'Meydan okuma başlamadı',
    message: 'Seçtiklerin silinecek.',
    confirmLabel: 'Çık',
  });

  const go = (next: Step) => {
    tapFeedback();
    setStep(next);
  };
  const back = () => (index > 0 ? setStep(steps[index - 1]) : goBack());

  const pickKind = (next: ChallengeKind) => {
    if (next !== kind) {
      setKind(next);
      // A new kind gets the steady target for the chosen period.
      setTarget(String(levels(next, days)[Math.min(1, levels(next, days).length - 1)].value));
    }
    tapFeedback();
  };

  const pickPeriod = (next: Period) => {
    setPeriod(next);
    if (kind) {
      const nextLevels = levels(kind, daysIn(rangeOf(next, todayIso())));
      setTarget(String(nextLevels[Math.min(1, nextLevels.length - 1)].value));
    }
  };

  const save = async () => {
    if (!kind || problem || !name.trim()) return;
    setSaving(true);
    let id: string;
    try {
      id = await createChallenge({ title: name, kind, target: amount, ...range });
    } catch (error) {
      console.warn('Challenge not made', (error as Error).message);
      showToast('Meydan okuma başlatılamadı. İnternetini kontrol et.');
      setSaving(false);
      return;
    }
    if (invited.length) {
      try {
        const asked = await inviteFriends(
          id,
          invited.map((friend) => friend.id),
        );
        showToast(asked === 1 ? `${invited[0].name} davet edildi` : `${asked} arkadaşına davet gitti`);
      } catch (error) {
        console.warn('Invites not sent', (error as Error).message);
        showToast('Başladı ama davetler gitmedi. Davet kodunu paylaşabilirsin.');
      }
    }
    successFeedback();
    allowLeave();
    router.replace({ pathname: '/challenge/[id]', params: { id } });
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.topRow}>
        <BackButton onPress={back} />
        <View style={styles.progress} accessibilityLabel={`Adım ${index + 1} / ${steps.length}`}>
          {steps.map((each, at) => (
            <View key={each} style={[styles.segment, at <= index && styles.segmentOn]} />
          ))}
        </View>
        <Text variant="caption" color="textSecondary">
          {index + 1} / {steps.length}
        </Text>
      </View>

      {step === 'who' ? (
        <>
          <PageHeader
            style={styles.header}
            eyebrow="Yeni meydan okuma"
            title="Kiminle?"
            subtitle="Kendine koyabilir ya da arkadaşlarını çağırabilirsin."
          />
          <ListGroup>
            <ListRow
              title="Yalnız, kendim için"
              subtitle="Yalnızca sen görürsün. Sonra istersen kodla arkadaş çağırırsın."
              leading="profile"
              selected={!withFriends}
              onPress={() => setWithFriends(false)}
            />
            <ListRow
              title="Arkadaşlarımla"
              subtitle="Seçtiklerine davet gider; kabul edenler katılır."
              leading="friends"
              selected={withFriends}
              onPress={() => setWithFriends(true)}
            />
          </ListGroup>
          {withFriends ? <FriendPicker friends={friends} selected={chosen} onChange={setChosen} /> : null}
          <Button
            label={withFriends && invited.length ? `${invited.length} arkadaşla devam et` : 'Devam et'}
            disabled={withFriends && friends.length > 0 && !invited.length}
            onPress={() => go('what')}
          />
          {withFriends ? (
            <Text variant="small" color="textSecondary" align="center">
              Katılanlar birbirinin yalnızca sayısını görür; hangi kitabı ya da hangi gün okuduğunu görmez.
            </Text>
          ) : null}
        </>
      ) : null}

      {step === 'what' ? (
        <>
          <PageHeader style={styles.header} eyebrow="Yeni meydan okuma" title="Ne sayılsın?" />
          <ListGroup>
            {kinds.map((each) => (
              <ListRow
                key={each.kind}
                title={kindLabel[each.kind]}
                subtitle={`${each.detail}. Ör. “${each.example}”`}
                selected={kind === each.kind}
                onPress={() => pickKind(each.kind)}
              />
            ))}
          </ListGroup>
          <Button label="Devam et" disabled={!kind} onPress={() => go('when')} />
        </>
      ) : null}

      {step === 'when' && kind ? (
        <>
          <PageHeader style={styles.header} eyebrow={kindLabel[kind]} title="Ne zamana kadar, kaç tane?" />
          <View style={styles.section}>
            <Text variant="label" color="textSecondary">
              Süre
            </Text>
            <View style={styles.chips}>
              {periods.map((each) => (
                <Chip key={each.period} label={each.label} selected={period === each.period} onPress={() => pickPeriod(each.period)} />
              ))}
            </View>
            <Text variant="small" color="textSecondary">
              {dayLabel(range.startsOn)} – {dayLabel(range.endsOn)} · {days} gün. Yalnızca bu günlerde okudukların sayılır.
            </Text>
          </View>
          <View style={styles.section}>
            <Text variant="label" color="textSecondary">
              Hedef
            </Text>
            <View style={styles.levels}>
              {levels(kind, days).map((level) => {
                const on = amount === level.value;
                return (
                  <Pressable
                    key={level.label}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      tapFeedback();
                      setTarget(String(level.value));
                    }}
                    style={({ pressed }) => [styles.level, on && styles.levelOn, pressed && styles.pressed]}
                  >
                    <Text variant="title" color={on ? 'accent' : 'text'}>
                      {level.value.toLocaleString('tr-TR')}
                    </Text>
                    <Text variant="caption" color="textSecondary">
                      {unit} · {level.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextField
              label={`Ya da kendin yaz (${unit})`}
              value={target}
              onChangeText={(value) => setTarget(value.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              maxLength={6}
              hint={problem ?? undefined}
              error={!!problem && target !== ''}
            />
          </View>
          <Button label="Devam et" disabled={!!problem} onPress={() => go('name')} />
        </>
      ) : null}

      {step === 'name' && kind ? (
        <>
          <PageHeader style={styles.header} eyebrow="Son adım" title="Adı ne olsun?" subtitle="Birini seç ya da kendin yaz." />
          <View style={styles.chips}>
            {ideas.map((idea) => (
              <Chip
                key={idea}
                label={idea}
                selected={name === idea}
                onPress={() => {
                  setTitle(idea);
                  setFromIdea(true);
                }}
              />
            ))}
          </View>
          <TextField
            label="Adı"
            value={name}
            onChangeText={(value) => {
              setTitle(value);
              setFromIdea(false);
            }}
            placeholder="Meydan okumanın adı" maxLength={60} />

          <Card style={styles.summary}>
            <SummaryRow
              label="Kiminle"
              value={invited.length ? `Sen, ${listNames(firstNames)}` : 'Yalnız'}
              onPress={() => setStep('who')}
            />
            <SummaryRow label="Hedef" value={goalPhrase(kind, amount)} onPress={() => setStep('what')} />
            <SummaryRow label="Ne zaman" value={`${dayLabel(range.startsOn)} – ${dayLabel(range.endsOn)}`} onPress={() => setStep('when')} />
          </Card>

          <Button
            label={invited.length ? 'Başlat ve davet gönder' : 'Başlat'}
            onPress={save}
            loading={saving}
            disabled={!name.trim() || saving}
          />
          <Text variant="small" color="textSecondary" align="center">
            {invited.length
              ? 'Davet ettiklerin profilinde görür, kabul ederse katılır. Davet kodunu da paylaşabilirsin.'
              : 'Başlattıktan sonra istersen arkadaş davet eder ya da kodu paylaşırsın.'}
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

// What the reader sets out to do: "4 kitap bitirmek", "20 gün okumak".
function goalPhrase(kind: ChallengeKind, amount: number): string {
  const n = amount.toLocaleString('tr-TR');
  switch (kind) {
    case 'books':
      return `${n} kitap bitirmek`;
    case 'pages':
      return `${n} sayfa okumak`;
    case 'days':
      return `${n} gün okumak`;
    case 'picked':
      return `Seçtiğin ${n} kitabı bitirmek`;
  }
}

// "Elif", "Elif ve Can", "Elif, Can ve 2 kişi".
function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} ve ${names[1]}`;
  return `${names[0]}, ${names[1]} ve ${names.length - 2} kişi`;
}

function SummaryRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Değiştirmek için geri döner"
      onPress={onPress}
      style={({ pressed }) => [styles.summaryRow, pressed && styles.pressed]}
    >
      <Text variant="caption" color="textSecondary" style={styles.summaryLabel}>
        {label}
      </Text>
      <Text variant="bodyStrong" numberOfLines={2} style={styles.summaryValue}>
        {value}
      </Text>
      <Icon name="edit" size={14} color="textMuted" />
    </Pressable>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  progress: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.xs,
  },
  segment: {
    flex: 1,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
  },
  segmentOn: {
    backgroundColor: colors.accent,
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
  levels: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  level: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: spacing.md,
    borderRadius: radii.control,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  levelOn: {
    borderColor: colors.accent,
  },
  pressed: {
    opacity: 0.7,
  },
  summary: {
    gap: spacing.md,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  summaryLabel: {
    width: 72,
  },
  summaryValue: {
    flex: 1,
  },
}));
