import { useState } from 'react';
import { View } from 'react-native';

import { Button, confirm, ListGroup, ListRow, Sheet, showToast, Text, TextField } from '@/components/ui';
import type { Friend } from '@/data/feed';
import { blockPerson, isBlocked, unblockPerson, useFeedState } from '@/features/feed/feedStore';
import { spacing, themed } from '@/theme';

import { REASONS, type ReportKind, type ReportReason, sendReport } from './reports';

// What the reader may do about someone else's post, comment, post-it, club
// message or profile: report it, and block its writer. One sheet for every
// place, so the words and the steps are the same everywhere.

export type SafetyTarget = { kind: ReportKind; id: string; person: Friend };

const NOUN: Record<ReportKind, string> = {
  post: 'gönderiyi',
  comment: 'yorumu',
  postit: "post-it'i",
  club_message: 'mesajı',
  profile: 'profili',
};

// Asks, then blocks. Returns whether the reader went ahead.
export async function confirmBlock(person: Friend): Promise<boolean> {
  const go = await confirm(
    `${person.name} engellensin mi?`,
    'Birbirinizin gönderilerini, yorumlarını, post-itlerini, notlarını, rafını ve kulüp mesajlarını görmezsiniz. Takip iki taraftan da kalkar. Engellendiğini ona söylemeyiz.',
    'Engelle',
  );
  if (go) {
    blockPerson(person.id);
    showToast(`${person.name} engellendi`);
  }
  return go;
}

export async function confirmUnblock(person: Friend): Promise<boolean> {
  const go = await confirm(
    `${person.name} engeli kalksın mı?`,
    'Yeniden birbirinizin paylaştıklarını görebilirsiniz. Takip kendiliğinden geri gelmez.',
    'Engeli kaldır',
    false,
  );
  if (go) {
    unblockPerson(person.id);
    showToast('Engel kaldırıldı');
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

  const blocked = target ? isBlocked(target.person.id, state) : false;

  return (
    <Sheet
      visible={!!target}
      onClose={close}
      title={sent ? 'Şikâyetin bize ulaştı' : target ? `Bu ${NOUN[target.kind]} şikâyet et` : undefined}
      subtitle={sent ? 'Bakıp gerekirse kaldıracağız. Teşekkürler.' : 'Kimin şikâyet ettiğini kimseye söylemeyiz.'}
    >
      {target && sent ? (
        <View style={styles.body}>
          {blocked ? null : (
            <Button
              variant="secondary"
              label={`${target.person.name} kişisini de engelle`}
              onPress={async () => {
                if (await confirmBlock(target.person)) close();
              }}
            />
          )}
          <Button label="Tamam" onPress={close} />
        </View>
      ) : target ? (
        <View style={styles.body}>
          <ListGroup>
            {REASONS.map((option) => (
              <ListRow
                key={option.value}
                title={option.label}
                selected={reason === option.value}
                chevron={false}
                onPress={() => setReason(option.value)}
              />
            ))}
          </ListGroup>
          <TextField
            label="Eklemek istediğin (isteğe bağlı)"
            value={details}
            onChangeText={setDetails}
            maxLength={500}
            multiline
          />
          <Button label="Şikâyet et" disabled={!reason} loading={sending} onPress={send} />
          {target.kind !== 'profile' && !blocked ? (
            <Text variant="caption" color="textMuted" align="center">
              Yalnızca görmek istemiyorsan {target.person.name} kişisini engelleyebilirsin.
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
