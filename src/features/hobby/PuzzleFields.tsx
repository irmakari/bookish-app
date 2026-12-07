import { View } from 'react-native';

import { Chip, Text, TextField } from '@/components/ui';
import { spacing, themed } from '@/theme';
import { t } from '@/i18n';

import { guessPuzzleKind, type PuzzleDetails, type PuzzleKind, puzzleKinds, puzzleProblems } from './hobby';

// The puzzle form as typed: numbers stay text until saved.
export type PuzzleForm = { kind: PuzzleKind; puzzles: string; solved: string };

// A new form for a book: its own details if it already is a puzzle book,
// else the kind its title suggests.
export function puzzleForm(title: string, existing?: { puzzleKind?: PuzzleKind; puzzles?: number; page?: number }): PuzzleForm {
  return {
    kind: existing?.puzzleKind ?? guessPuzzleKind(title) ?? 'other',
    puzzles: existing?.puzzles ? String(existing.puzzles) : '',
    solved: existing?.puzzles && existing.page ? String(existing.page) : '',
  };
}

// The details to save, or null while something is missing or wrong.
export function puzzleDetails(form: PuzzleForm): PuzzleDetails | null {
  const problems = puzzleProblems(form);
  if (problems.puzzles || problems.solved) return null;
  return { kind: form.kind, puzzles: Number(form.puzzles), solved: Number(form.solved || 0) };
}

type PuzzleFieldsProps = {
  form: PuzzleForm;
  onChange: (form: PuzzleForm) => void;
  // Whether saving was tried, so a missing count is pointed out.
  tried: boolean;
};

// Kind, how many puzzles the book has and how many are solved already.
export function PuzzleFields({ form, onChange, tried }: PuzzleFieldsProps) {
  const problems = puzzleProblems(form);
  const puzzlesHint =
    problems.puzzles === 'missing' ? t().hobby.puzzlesMissing : problems.puzzles === 'range' ? t().hobby.puzzlesRange : null;
  const solvedHint = problems.solved === 'tooMany' ? t().hobby.solvedTooMany : null;
  const digits = (text: string) => text.replace(/[^0-9]/g, '');

  return (
    <View style={styles.root}>
      <View style={styles.group}>
        <Text variant="label" color="textSecondary">
          {t().hobby.kind}
        </Text>
        <View style={styles.chips}>
          {puzzleKinds.map((kind) => (
            <Chip key={kind} label={t().hobby.kinds[kind]} selected={form.kind === kind} onPress={() => onChange({ ...form, kind })} />
          ))}
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField
            label={t().hobby.puzzles}
            value={form.puzzles}
            onChangeText={(text) => onChange({ ...form, puzzles: digits(text) })}
            keyboardType="number-pad"
            placeholder="120"
            error={!!puzzlesHint && (tried || !!form.puzzles)}
            hint={tried || form.puzzles ? (puzzlesHint ?? undefined) : undefined}
            maxLength={4}
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label={t().hobby.solved}
            value={form.solved}
            onChangeText={(text) => onChange({ ...form, solved: digits(text) })}
            keyboardType="number-pad"
            placeholder="0"
            error={!!solvedHint}
            hint={solvedHint ?? undefined}
            maxLength={4}
          />
        </View>
      </View>
    </View>
  );
}

const styles = themed(() => ({
  root: {
    gap: spacing.lg,
  },
  group: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
}));
