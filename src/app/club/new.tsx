import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, Card, Chip, Icon, PageHeader, Screen, showToast, Text, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { AccessPicker } from '@/features/club/AccessPicker';
import { BookPicker, deadlineFrom, DeadlinePicker } from '@/features/club/BookPicker';
import { createClub, MAX_SEATS } from '@/features/club/clubStore';
import { SeatPicker } from '@/features/club/SeatPicker';
import { suspendedOr } from '@/features/safety/suspension';
import { hasBlockedWord } from '@/lib/contentFilter';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';
import { locale, t } from '@/i18n';

// A new club in three steps, as with a new challenge: the book, then how
// the club reads it (until when, how many, who can join), and last its name,
// with what was chosen to look over.

type Step = 'book' | 'plan' | 'name';
const steps: Step[] = ['book', 'plan', 'name'];

const longDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });

export default function NewClubScreen() {
  const [step, setStep] = useState<Step>('book');
  const [name, setName] = useState('');
  const [about, setAbout] = useState('');
  const [book, setBook] = useState<Book | null>(null);
  const [endsOn, setEndsOn] = useState<string | undefined>(() => deadlineFrom(30));
  const [seats, setSeats] = useState(MAX_SEATS);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const words = t().club;
  const index = steps.indexOf(step);
  const ready = name.trim().length > 0 && !!book;
  const dirty = name.trim().length > 0 || about.trim().length > 0 || !!book;
  const allowLeave = useConfirmLeave(dirty, {
    title: words.newLeaveTitle,
    message: words.newLeaveBody,
    confirmLabel: t().manual.leave,
  });
  const ideas = book ? words.nameIdeas(book.title, book.author).filter((idea) => idea.length <= 40) : [];

  const go = (next: Step) => {
    tapFeedback();
    setStep(next);
  };
  const back = () => (index > 0 ? setStep(steps[index - 1]) : goBack());

  const save = async () => {
    if (!book || !ready) return;
    if (hasBlockedWord(name, about)) return showToast(t().common.notAllowed);
    setSaving(true);
    try {
      const id = await createClub({ name, about, book, endsOn, seats, open });
      successFeedback();
      allowLeave();
      router.replace({ pathname: '/club/[id]', params: { id } });
    } catch (error) {
      const message = (error as Error).message;
      console.warn('Club not made', message);
      showToast(message.includes('Too many clubs founded') ? words.tooManyFounded : suspendedOr({ message }, words.createFailed));
      setSaving(false);
    }
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <View style={styles.topRow}>
        <BackButton onPress={back} />
        <View style={styles.progress} accessibilityLabel={t().challenge.step(index + 1, steps.length)}>
          {steps.map((each, at) => (
            <View key={each} style={[styles.segment, at <= index && styles.segmentOn]} />
          ))}
        </View>
        <Text variant="caption" color="textSecondary">
          {index + 1} / {steps.length}
        </Text>
      </View>

      {step === 'book' ? (
        <>
          <PageHeader style={styles.header} eyebrow={t().clubs.create} title={words.whichBook} subtitle={words.whichBookHint} />
          <BookPicker picked={book} onPick={setBook} />
          <Button label={t().challenge.continue} disabled={!book} onPress={() => go('plan')} />
        </>
      ) : null}

      {step === 'plan' ? (
        <>
          <PageHeader style={styles.header} eyebrow={book?.title ?? t().clubs.create} title={words.howTitle} />
          <View style={styles.section}>
            <Text variant="label" color="textSecondary">
              {words.deadline}
            </Text>
            <DeadlinePicker value={endsOn} onChange={setEndsOn} />
          </View>
          <View style={styles.section}>
            <Text variant="label" color="textSecondary">
              {words.seats}
            </Text>
            <SeatPicker value={seats} onChange={setSeats} />
          </View>
          <View style={styles.section}>
            <Text variant="label" color="textSecondary">
              {words.whoJoins}
            </Text>
            <AccessPicker open={open} onChange={setOpen} />
          </View>
          <Button label={t().challenge.continue} onPress={() => go('name')} />
        </>
      ) : null}

      {step === 'name' && book ? (
        <>
          <PageHeader style={styles.header} eyebrow={t().challenge.lastStep} title={words.nameTitle} subtitle={words.nameHint} />
          {ideas.length ? (
            <View style={styles.chips}>
              {ideas.map((idea) => (
                <Chip key={idea} label={idea} selected={name === idea} onPress={() => setName(idea)} />
              ))}
            </View>
          ) : null}
          <TextField label={words.name} value={name} onChangeText={setName} placeholder={words.namePlaceholder} maxLength={40} />
          <TextField
            label={words.about}
            value={about}
            onChangeText={setAbout}
            placeholder={words.aboutPlaceholder}
            maxLength={200}
            multiline
          />

          <Card style={styles.summary}>
            <SummaryRow label={words.summaryBook} value={book.title} onPress={() => setStep('book')} />
            <SummaryRow
              label={words.summaryUntil}
              value={endsOn ? longDate(endsOn) : words.deadlines.none}
              onPress={() => setStep('plan')}
            />
            <SummaryRow
              label={words.summaryWho}
              value={`${words.seatsOption(seats)} · ${open ? words.openToAll : words.inviteOnly}`}
              onPress={() => setStep('plan')}
            />
          </Card>

          <Button label={words.create} onPress={save} loading={saving} disabled={!ready || saving} />
          <Text variant="small" color="textSecondary" align="center">
            {words.createNote}
          </Text>
        </>
      ) : null}
    </Screen>
  );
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
