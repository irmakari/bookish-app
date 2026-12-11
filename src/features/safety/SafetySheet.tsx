import { useState } from 'react';
import { View } from 'react-native';

import { Button, confirm, ListGroup, ListRow, Sheet, showToast, Text, TextField } from '@/components/ui';
import type { Friend } from '@/data/feed';
import { blockPerson, isBlocked, unblockPerson, useFeedState } from '@/features/feed/feedStore';
import { spacing, themed } from '@/theme';

import { REASONS, type ReportKind, type ReportReason, sendReport } from './reports';
import { t } from '@/i18n';

// What the reader may do about someone else's post, comment, post-it, club
// message or profile: report it, and block its writer. One sheet for every
// place, so the words and the steps are the same everywhere.

// `person` is whoever wrote it, offered for blocking too; an open club seen
// from outside has no one to name.
export type SafetyTarget = { kind: ReportKind; id: string; person?: Friend };


// Asks, then blocks. Returns whether the reader went ahead.
export async function confirmBlock(person: Friend): Promise<boolean> {
  const go = await confirm(
    t().safety.blockTitle(person.name),
    t().safety.blockBody,
    t().visit.block,
  );
  if (go) {
    blockPerson(person.id);
    showToast(t().safety.blocked(person.name));
  }
  return go;
}

export async function confirmUnblock(person: Friend): Promise<boolean> {
  const go = await confirm(
    t().safety.unblockTitle(person.name),
    t().safety.unblockBody,
    t().blocked.unblock,
    false,
  );
  if (go) {
    unblockPerson(person.id);
    showToast(t().safety.unblocked);
  }
  return go;
}

type SafetySheetProps = {
  target: SafetyTarget | null;
  onClose: () => void;
};

// Opens on the reasons to report. After sending, offers to block too.
export function SafetySheet({ target, onClose }: SafetySheetProps) {
  const state = useFeedState();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const close = () => {
    onClose();
    setReason(null);
    setDetails('');
    setSent(false);
  };

  const send = async () => {
    if (!target || !reason) return;
    setSending(true);
    const ok = await sendReport(target.kind, target.id, reason, details);
    setSending(false);
    if (ok) setSent(true);
  };

  // Nothing to offer blocking for when there is no one to block.
  const person = target?.person;
  const blocked = person ? isBlocked(person.id, state) : true;

  return (
    <Sheet
      visible={!!target}
      onClose={close}
      title={sent ? t().safety.sent : target ? t().safety.reportTitle(t().safety.nouns[target.kind]) : undefined}
      subtitle={sent ? t().safety.sentBody : t().safety.anonymous}
    >
      {target && sent ? (
        <View style={styles.body}>
          {blocked || !person ? null : (
            <Button
              variant="secondary"
              label={t().safety.blockToo(person.name)}
              onPress={async () => {
                if (await confirmBlock(person)) close();
              }}
            />
          )}
          <Button label={t().common.ok} onPress={close} />
        </View>
      ) : target ? (
        <View style={styles.body}>
          <ListGroup>
            {REASONS.map((option) => (
              <ListRow
                key={option}
                title={t().safety.reasons[option]}
                selected={reason === option}
                chevron={false}
                onPress={() => setReason(option)}
              />
            ))}
          </ListGroup>
          <TextField
            label={t().safety.details}
            value={details}
            onChangeText={setDetails}
            maxLength={500}
            multiline
          />
          <Button label={t().safety.report} disabled={!reason} loading={sending} onPress={send} />
          {target.kind !== 'profile' && !blocked && person ? (
            <Text variant="caption" color="textMuted" align="center">
              {t().safety.justBlock(person.name)}
            </Text>
          ) : null}
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = themed(() => ({
  body: {
    gap: spacing.md,
  },
}));
