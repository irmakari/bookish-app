import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Button, Chip, confirm, Icon, ListRow, Sheet, showToast, StarRating, Text, TextField, useAfterSheet } from '@/components/ui';
import type { Book } from '@/data/books';
import { successFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed } from '@/theme';

import {
  deleteNote,
  deleteQuote,
  type Note,
  type Quote,
  saveNote,
  saveQuote,
  setPage,
  setRating,
  setStatus,
} from './libraryStore';
import { MoodPicker } from './MoodPicker';
import { parsePage, ProgressField, useProgressEntry } from './ProgressField';
import { percentAt } from './percentMode';
import type { ReadingMood } from '@/data/readingMoods';
import { t } from '@/i18n';

// A page number typed by the reader: digits only, within the book.
type EditorProps<T> = { book: Book; item: T | null; onClose: () => void; onSaved?: (id: string) => void };

export function NoteSheet({
  book,
  note,
  visible,
  onClose,
  onSaved,
  footer,
  onHidden,
}: {
  book: Book;
  note: Note | null;
  visible: boolean;
  onClose: () => void;
  // Told the id of a note just added, to place it in the journal.
  onSaved?: (id: string) => void;
  // More for the note where it is, such as moving it to another page.
  footer?: ReactNode;
  // Once the sheet has gone: see `useAfterSheet`.
  onHidden?: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onHidden={onHidden}
      title={note ? t().editors.editNote : t().editors.addNote}
      subtitle={book.title}
    >
      {/* Built fresh on each opening, so it starts from the note being edited. */}
      {visible ? <NoteForm key={note?.id ?? 'new'} book={book} item={note} onClose={onClose} onSaved={onSaved} /> : null}
      {visible ? footer : null}
    </Sheet>
  );
}

function NoteForm({ book, item: note, onClose, onSaved }: EditorProps<Note>) {
  const [text, setText] = useState(note?.text ?? '');
  const [page, setPageText] = useState(note ? String(note.page) : book.page ? String(book.page) : '');
  // Private unless the reader says otherwise, note by note.
  const [shared, setShared] = useState(note?.shared ?? false);

  const parsed = parsePage(page, book.pages);
  const ready = text.trim().length > 0 && !parsed.problem;

  return (
    <>
      <TextField
        label={t().editors.page}
        value={page}
        onChangeText={(value) => setPageText(value.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder={`1–${book.pages}`}
        hint={parsed.problem ?? undefined}
        error={!!parsed.problem}
        maxLength={5}
      />
      <TextField
        label={t().editors.note}
        value={text}
        onChangeText={setText}
        placeholder={t().editors.notePlaceholder}
        multiline
        maxLength={1000}
        autoFocus={!note}
      />
      <ListRow
        bare
        title={t().editors.shareWithFriends}
        subtitle={
          shared
            ? t().editors.sharedDetail
            : note?.legacy
              ? t().editors.legacyDetail
              : t().editors.privateDetail
        }
        trailing={
          <Switch
            value={shared}
            onValueChange={setShared}
            accessibilityLabel={t().editors.shareWithFriends}
            trackColor={{ true: colors.accent, false: colors.border }}
            thumbColor={colors.surface}
            ios_backgroundColor={colors.border}
          />
        }
      />
      <Button
        label={note ? t().common.save : t().editors.saveNote}
        disabled={!ready}
        onPress={() => {
          const savedId = saveNote(book.id, { id: note?.id, text: text.trim(), page: parsed.page ?? 0, shared });
          if (!note) onSaved?.(savedId);
          successFeedback();
          showToast(note ? t().editors.noteUpdated : t().editors.noteAdded);
          onClose();
        }}
      />
      {note ? (
        <Button
          variant="quiet"
          label={t().editors.deleteNote}
          onPress={async () => {
            if (await confirm(t().editors.deleteNoteTitle, t().editors.deleteNoteBody, t().common.delete)) {
              deleteNote(book.id, note.id);
              showToast(t().editors.noteDeleted);
              onClose();
            }
          }}
        />
      ) : null}
    </>
  );
}

export function QuoteSheet({
  book,
  quote,
  visible,
  onClose,
  onSaved,
  footer,
  onHidden,
}: {
  book: Book;
  quote: Quote | null;
  visible: boolean;
  onClose: () => void;
  onSaved?: (id: string) => void;
  footer?: ReactNode;
  onHidden?: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onHidden={onHidden}
      title={quote ? t().editors.editQuote : t().editors.addQuote}
      subtitle={book.title}
    >
      {visible ? <QuoteForm key={quote?.id ?? 'new'} book={book} item={quote} onClose={onClose} onSaved={onSaved} /> : null}
      {visible ? footer : null}
    </Sheet>
  );
}

function QuoteForm({ book, item: quote, onClose, onSaved }: EditorProps<Quote>) {
  const [text, setText] = useState(quote?.text ?? '');
  const [page, setPageText] = useState(quote ? String(quote.page) : book.page ? String(book.page) : '');
  const [photo, setPhoto] = useState<string | undefined>(quote?.photoUri);

  const parsed = parsePage(page, book.pages);
  const ready = text.trim().length > 0 && !parsed.problem;

  const pick = async (camera: boolean) => {
    // The system photo picker needs no permission; only the camera does.
    if (camera) {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        showToast(t().editors.cameraDenied);
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true };
    const result = camera
      ? await ImagePicker.launchCameraAsync(options).catch(() => null)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (!result) {
      showToast(t().editors.noCamera);
      return;
    }
    if (!result.canceled && result.assets[0]) setPhoto(result.assets[0].uri);
  };

  return (
    <>
      <View style={styles.photoRow}>
        {photo ? (
          <View style={styles.photoWrap}>
            <Image source={{ uri: photo }} style={styles.photo} contentFit="cover" />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t().editors.removePhoto}
              onPress={() => setPhoto(undefined)}
              style={styles.photoRemove}
            >
              <Icon name="close" size={12} color="textOnAccent" strokeWidth={2.5} />
            </Pressable>
          </View>
        ) : null}
        <View style={styles.photoButtons}>
          <Chip label={t().editors.pagePhoto} icon="camera" selected={false} onPress={() => pick(true)} />
          <Chip label={t().editors.fromGallery} icon="photo" selected={false} onPress={() => pick(false)} />
        </View>
      </View>
      {photo ? (
        <Text variant="caption" color="textMuted">
          {t().editors.photoNote}
        </Text>
      ) : null}
      <TextField
        label={t().editors.quote}
        value={text}
        onChangeText={setText}
        placeholder={t().editors.quotePlaceholder}
        multiline
        maxLength={600}
      />
      <TextField
        label={t().editors.page}
        value={page}
        onChangeText={(value) => setPageText(value.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder={`1–${book.pages}`}
        hint={parsed.problem ?? undefined}
        error={!!parsed.problem}
        maxLength={5}
      />
      <Button
        label={quote ? t().common.save : t().editors.saveQuote}
        disabled={!ready}
        onPress={() => {
          const savedId = saveQuote(book.id, { id: quote?.id, text: text.trim(), page: parsed.page ?? 0, photoUri: photo });
          if (!quote) onSaved?.(savedId);
          successFeedback();
          showToast(quote ? t().editors.quoteUpdated : t().editors.quoteAdded);
          onClose();
        }}
      />
      {quote ? (
        <Button
          variant="quiet"
          label={t().editors.deleteQuote}
          onPress={async () => {
            if (await confirm(t().editors.deleteQuoteTitle, t().editors.deleteQuoteBody, t().common.delete)) {
              deleteQuote(book.id, quote.id);
              showToast(t().editors.quoteDeleted);
              onClose();
            }
          }}
        />
      ) : null}
    </>
  );
}

// Moving the bookmark: type the page, or step it along.
export function PageSheet({
  book,
  visible,
  onClose,
  onFinished,
  onSaved,
}: {
  book: Book;
  visible: boolean;
  onClose: () => void;
  onFinished: () => void;
  // After a save that did not finish the book (that one goes to onFinished).
  onSaved?: () => void;
}) {
  // The finish sheet waits until this one has gone.
  const { after, run } = useAfterSheet();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onHidden={run}
      title={t().progress.whereTitle}
      subtitle={t().progress.titlePages(book.title, book.pages)}
    >
      {visible ? <PageForm book={book} onClose={onClose} onFinished={() => after(onFinished)} onSaved={onSaved} /> : null}
    </Sheet>
  );
}

function PageForm({
  book,
  onClose,
  onFinished,
  onSaved,
}: {
  book: Book;
  onClose: () => void;
  onFinished: () => void;
  onSaved?: () => void;
}) {
  const entry = useProgressEntry(book, book.page ?? 0);
  const [mood, setMood] = useState<ReadingMood | null>(null);
  const value = entry.page ?? 0;
  // On a book followed by percentage the field already says how far; the
  // line under it says which page of the printed book that is.
  const hint = entry.percent ? t().progress.aboutPagePrinted(value, book.pages) : t().progress.done(percentAt(value, book.pages));

  return (
    <>
      <ProgressField book={book} entry={entry} hint={hint} />
      <View style={styles.steps}>
        {(entry.percent ? [-5, 5, 10, 25] : [-10, 10, 25, 50]).map((by) => (
          <Chip
            key={by}
            label={`${by > 0 ? '+' : '-'}${entry.percent ? t().book.percent(Math.abs(by)) : Math.abs(by)}`}
            selected={false}
            onPress={() => entry.step(by)}
          />
        ))}
        <Chip label={entry.percent ? t().book.percent(100) : t().progress.lastPage} selected={false} onPress={entry.toEnd} />
      </View>
      {/* Only a step forward is a reading, so only then is there a mood to keep. */}
      {value > (book.page ?? 0) ? <MoodPicker value={mood} onChange={setMood} /> : null}
      <Button
        label={t().common.save}
        disabled={entry.page === null}
        onPress={() => {
          setPage(book.id, value, { mood: mood ?? undefined });
          // A finished book's sheet is held until this one has gone (see PageSheet).
          if (value >= book.pages && book.status !== 'read') {
            onFinished();
            onClose();
          } else {
            onClose();
            showToast(entry.percent ? t().progress.ribbonAt(percentAt(value, book.pages)) : t().progress.ribbonPage(value));
            onSaved?.();
          }
        }}
      />
    </>
  );
}

// The moment a book is finished: a little celebration and a rating.
export function FinishSheet({
  book,
  visible,
  onClose,
  onHidden,
}: {
  book: Book;
  visible: boolean;
  onClose: () => void;
  // Once the sheet has gone: see `useAfterSheet`.
  onHidden?: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} onHidden={onHidden} title={t().editors.finishTitle} subtitle={book.title}>
      {visible ? <FinishForm book={book} onClose={onClose} /> : null}
    </Sheet>
  );
}

function FinishForm({ book, onClose }: { book: Book; onClose: () => void }) {
  const [rating, setValue] = useState<number | undefined>(book.rating);

  return (
    <>
      <Text color="textSecondary">
        {t().editors.finishBody}
      </Text>
      <View style={styles.finishStars}>
        <StarRating value={rating} onChange={setValue} size={36} />
      </View>
      <Button
        label={t().editors.markRead}
        onPress={() => {
          setStatus(book.id, 'read');
          setRating(book.id, rating);
          successFeedback();
          showToast(t().editors.congrats);
          onClose();
        }}
      />
      <Button variant="quiet" label={t().editors.notYet} onPress={onClose} />
    </>
  );
}

const styles = themed(() => ({
  photoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  photoWrap: {
    width: 64,
    height: 84,
  },
  photo: {
    width: 64,
    height: 84,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  photoRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButtons: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  steps: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  finishStars: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
  },
}));
