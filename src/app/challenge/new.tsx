import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, Card, Chip, Icon, ListGroup, ListRow, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import { monthNames } from '@/data/readingLog';
import { FriendPicker, useChallengeFriends } from '@/features/challenges/FriendPicker';
import { amountOf, type ChallengeKind, createChallenge, inviteFriends, kindLabel, unitOf } from '@/features/challenges/challengeStore';
import { dayLabel } from '@/features/library/DayPicker';
import { todayIso } from '@/lib/dates';
import { hasBlockedWord } from '@/lib/contentFilter';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';
import { locale, t } from '@/i18n';
import { suspendedOr } from '@/features/safety/suspension';

// A new challenge, one question at a time: who with, what counts, until
// when and how many, and last what it is called, with names to pick from.

const kinds: ChallengeKind[] = ['books', 'pages', 'days', 'picked'];

type Period = 'week' | 'month' | 'thirty' | 'year';
const periods: Period[] = ['week', 'month', 'thirty', 'year'];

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
type Level = 'easy' | 'steady' | 'bold';
function levels(kind: ChallengeKind, days: number): { level: Level; value: number }[] {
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
    { level: 'easy' as const, value: shape(base * 0.5) },
    { level: 'steady' as const, value: shape(base) },
    { level: 'bold' as const, value: shape(base * 1.5) },
  ];
  return all.filter((each, index) => all.findIndex((other) => other.value === each.value) === index);
}

// Names to pick from, made from what was chosen.
function nameIdeas(kind: ChallengeKind, period: Period, target: number, days: number, startsOn: string, friendNames: string[]): string[] {
  const words = t().challenge;
  const month = monthNames[Number(startsOn.slice(5, 7)) - 1];
  const number = target.toLocaleString(locale());
  const amount = amountOf(kind, target);
  const dated =
    kind === 'days'
      ? period === 'month'
        ? words.ideaMonthDays(month, number)
        : period === 'week'
          ? words.ideaWeekDays(number)
          : words.ideaSpanDays(days, number)
      : period === 'month'
        ? words.ideaMonth(month, amount)
        : period === 'week'
          ? words.ideaWeek(amount)
          : period === 'thirty'
            ? words.ideaThirty(amount)
            : words.ideaYear(amount);

  const monthIndex = Number(startsOn.slice(5, 7)) - 1;
  const season = monthIndex <= 1 || monthIndex === 11 ? 'winter' : monthIndex <= 4 ? 'spring' : monthIndex <= 7 ? 'summer' : 'autumn';
  const flavour = kind === 'books' ? [words.seasonReads[season], ...words.flavour.books] : words.flavour[kind];
  const together =
    friendNames.length === 1
      ? [kind === 'days' ? words.readingDaysWith(friendNames[0]) : words.bookRaceWith(friendNames[0])]
      : friendNames.length > 1
        ? [words.readingCrew]
        : [];
  return [...new Set([dated, ...together, ...flavour])].filter((idea) => idea.length <= 60);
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
  const words = t().challenge;
  const max = kind === 'days' ? days : kind === 'pages' ? 100000 : 1000;
  const problem =
    target === '' || !Number.isInteger(amount) || amount < 1
      ? words.pickNumber
      : amount > max
        ? kind === 'days'
          ? words.daysInPeriod(days)
          : words.atMost(max.toLocaleString(locale()))
        : null;
  const invited = withFriends ? friends.filter((friend) => chosen.includes(friend.id)) : [];
  const firstNames = invited.map((friend) => friend.name.split(' ')[0]);
  const ideas = kind ? nameIdeas(kind, period, amount, days, range.startsOn, firstNames) : [];

  // A picked idea that no longer fits ("Aralık’ta 4 kitap" after the
  // target became 6) is dropped rather than left wrong.
  const name = fromIdea && !ideas.includes(title) ? '' : title;

  const allowLeave = useConfirmLeave(index > 0 || chosen.length > 0, {
    title: words.notStartedTitle,
    message: words.notStartedMessage,
    confirmLabel: t().confirm.leave,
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
    if (hasBlockedWord(name)) return showToast(t().common.notAllowed);
    setSaving(true);
    let id: string;
    try {
      id = await createChallenge({ title: name, kind, target: amount, ...range });
    } catch (error) {
      console.warn('Challenge not made', (error as Error).message);
      showToast(suspendedOr(error as Error, t().challenge.startFailed));
      setSaving(false);
      return;
    }
    if (invited.length) {
      try {
        const asked = await inviteFriends(
          id,
          invited.map((friend) => friend.id),
        );
        showToast(asked === 1 ? t().challenge.invitedOne(invited[0].name) : t().challenge.invitesSent(asked));
      } catch (error) {
        console.warn('Invites not sent', (error as Error).message);
        showToast(t().challenge.startedNoInvites);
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
        <View style={styles.progress} accessibilityLabel={words.step(index + 1, steps.length)}>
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
            eyebrow={words.newChallenge}
            title={words.whoWith}
            subtitle={words.whoWithHint}
          />
          <ListGroup>
            <ListRow
              title={words.alone}
              subtitle={words.aloneHint}
              leading="profile"
              selected={!withFriends}
              onPress={() => setWithFriends(false)}
            />
            <ListRow
              title={words.withFriends}
              subtitle={words.withFriendsHint}
              leading="friends"
              selected={withFriends}
              onPress={() => setWithFriends(true)}
            />
          </ListGroup>
          {withFriends ? <FriendPicker friends={friends} selected={chosen} onChange={setChosen} /> : null}
          <Button
            label={withFriends && invited.length ? words.continueWith(invited.length) : words.continue}
            disabled={withFriends && friends.length > 0 && !invited.length}
            onPress={() => go('what')}
          />
          {withFriends ? (
            <Text variant="small" color="textSecondary" align="center">
              {words.onlyNumbers}
            </Text>
          ) : null}
        </>
      ) : null}

      {step === 'what' ? (
        <>
          <PageHeader style={styles.header} eyebrow={words.newChallenge} title={words.whatCounts} />
          <ListGroup>
            {kinds.map((each) => (
              <ListRow
                key={each}
                title={kindLabel[each]}
                subtitle={words.kindLine(words.kindInfo[each].detail, words.kindInfo[each].example)}
                selected={kind === each}
                onPress={() => pickKind(each)}
              />
            ))}
          </ListGroup>
          <Button label={words.continue} disabled={!kind} onPress={() => go('when')} />
        </>
      ) : null}

      {step === 'when' && kind ? (
        <>
          <PageHeader style={styles.header} eyebrow={kindLabel[kind]} title={words.untilWhen} />
          <View style={styles.section}>
            <Text variant="label" color="textSecondary">
              {words.period}
            </Text>
            <View style={styles.chips}>
              {periods.map((each) => (
                <Chip key={each} label={words.periods[each]} selected={period === each} onPress={() => pickPeriod(each)} />
              ))}
            </View>
            <Text variant="small" color="textSecondary">
              {words.periodLine(dayLabel(range.startsOn), dayLabel(range.endsOn), days)}
            </Text>
          </View>
          <View style={styles.section}>
            <Text variant="label" color="textSecondary">
              {words.target}
            </Text>
            <View style={styles.levels}>
              {levels(kind, days).map((level) => {
                const on = amount === level.value;
                return (
                  <Pressable
                    key={level.level}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      tapFeedback();
                      setTarget(String(level.value));
                    }}
                    style={({ pressed }) => [styles.level, on && styles.levelOn, pressed && styles.pressed]}
                  >
                    <Text variant="title" color={on ? 'accent' : 'text'}>
                      {level.value.toLocaleString(locale())}
                    </Text>
                    <Text variant="caption" color="textSecondary">
                      {unitOf(kind, level.value)} · {words.levels[level.level]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextField
              label={words.typeYourOwn(unitOf(kind, 2))}
              value={target}
              onChangeText={(value) => setTarget(value.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              maxLength={6}
              hint={problem ?? undefined}
              error={!!problem && target !== ''}
            />
          </View>
          <Button label={words.continue} disabled={!!problem} onPress={() => go('name')} />
        </>
      ) : null}

      {step === 'name' && kind ? (
        <>
          <PageHeader style={styles.header} eyebrow={words.lastStep} title={words.whatName} subtitle={words.whatNameHint} />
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
            label={words.name}
            value={name}
            onChangeText={(value) => {
              setTitle(value);
              setFromIdea(false);
            }}
            placeholder={words.namePlaceholder}
            maxLength={60}
          />

          <Card style={styles.summary}>
            <SummaryRow
              label={words.who}
              value={invited.length ? words.youAnd(listNames(firstNames)) : words.justYou}
              onPress={() => setStep('who')}
            />
            <SummaryRow label={words.target} value={goalPhrase(kind, amount)} onPress={() => setStep('what')} />
            <SummaryRow label={words.when} value={`${dayLabel(range.startsOn)} – ${dayLabel(range.endsOn)}`} onPress={() => setStep('when')} />
          </Card>

          <Button
            label={invited.length ? words.startAndInvite : words.start}
            onPress={save}
            loading={saving}
            disabled={!name.trim() || saving}
          />
          <Text variant="small" color="textSecondary" align="center">
            {invited.length ? words.invitedSeeIt : words.inviteLater}
          </Text>
        </>
      ) : null}
    </Screen>
  );
}

// What the reader sets out to do: "4 kitap bitirmek", "Finish 4 books".
function goalPhrase(kind: ChallengeKind, amount: number): string {
  return t().challenge.goal[kind](amount, amount.toLocaleString(locale()));
}

// "Elif", "Elif ve Can", "Elif, Can ve 2 kişi".
function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return t().challenge.twoNames(names[0], names[1]);
  return t().challenge.manyNames(names[0], names[1], names.length - 2);
}

function SummaryRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t().challenge.goesBack}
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
