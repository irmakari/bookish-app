import { Share, View } from 'react-native';

import { BackButton, Button, confirm, EmptyState, PageHeader, Screen, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { letUnsavedGo, picturesMissing, sendUnsavedAgain, unsavedFreshness, useLibrary, useUnsaved } from '@/features/library/libraryStore';
import { type Unsaved, wordsOf } from '@/features/library/unsaved';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// The changes the server turned away for good, each with a way to send it
// again as it was, to take out what the reader wrote, or to let it go. One
// that would undo what the phone shows now is sent only once the reader
// says so.
export default function UnsavedScreen() {
  const list = useUnsaved();
  // Read again whenever the library changes, so each change is weighed
  // against what the phone shows now.
  useLibrary();
  const s = t().unsaved;

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader title={s.title} subtitle={s.subtitle} />
      {list.length === 0 ? (
        <EmptyState title={s.emptyTitle} body={s.emptyBody} />
      ) : (
        [...list].reverse().map((item) => <Change key={item.op.id} item={item} />)
      )}
    </Screen>
  );
}

// What the change was about: its kind, and the book when it has one.
function titleOf(item: Unsaved): string {
  const s = t().unsaved;
  const kind = s.kinds[item.op.kind] ?? s.other;
  const args = item.op.args as { bookId?: unknown; book?: { id?: unknown; title?: unknown } } | null;
  const id = typeof args?.bookId === 'string' ? args.bookId : typeof args?.book?.id === 'string' ? args.book.id : null;
  const title = (id ? bookById(id)?.title : undefined) ?? (typeof args?.book?.title === 'string' ? args.book.title : null);
  return title ? `${kind} · ${title}` : kind;
}

function Change({ item }: { item: Unsaved }) {
  const s = t().unsaved;
  const words = wordsOf(item.op);
  const missing = picturesMissing(item);
  const fresh = unsavedFreshness(item);

  const letGo = async () => {
    if (await confirm(s.letGoTitle, s.letGoBody, s.letGo)) letUnsavedGo(item.op.id);
  };

  const sendAnyway = async () => {
    if (await confirm(s.anywayTitle, s.anywayBody, s.anyway)) sendUnsavedAgain(item.op.id, true);
  };

  return (
    <View style={styles.card}>
      <Text variant="bodyStrong">{titleOf(item)}</Text>
      {words ? (
        <View style={styles.words}>
          <Text variant="body" selectable>
            {words}
          </Text>
          <Text variant="caption" color="textMuted">
            {s.selectHint}
          </Text>
        </View>
      ) : null}
      <Text variant="small" color="textSecondary">
        {missing ? s.why.picture : s.why[item.why]}
      </Text>
      {!missing && fresh !== 'same' ? (
        <Text variant="small" color="danger">
          {s.fresh[fresh]}
        </Text>
      ) : null}
      <View style={styles.actions}>
        {missing ? null : fresh === 'same' ? (
          <Button size="sm" variant="secondary" label={s.retry} style={styles.action} onPress={() => sendUnsavedAgain(item.op.id)} />
        ) : (
          <Button size="sm" variant="secondary" label={s.anyway} style={styles.action} onPress={() => void sendAnyway()} />
        )}
        {words ? (
          <Button size="sm" variant="quiet" label={s.share} style={styles.action} onPress={() => void Share.share({ message: words })} />
        ) : null}
        <Button size="sm" variant="quiet" label={s.letGo} style={styles.action} onPress={() => void letGo()} />
      </View>
    </View>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  words: {
    gap: spacing.xs,
  },
  actions: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  action: {
    alignSelf: 'flex-start' as const,
  },
}));
