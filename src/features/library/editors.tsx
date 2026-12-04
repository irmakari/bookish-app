import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Button, Chip, confirm, Icon, ListRow, Sheet, showToast, StarRating, Text, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { successFeedback } from '@/lib/haptics';
import { colors, radii, spacing, themed, typography } from '@/theme';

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
import type { ReadingMood } from '@/data/readingMoods';

// A page number typed by the reader: digits only, within the book.
function parsePage(text: string, max: number): { page: number | null; problem: string | null } {
  if (!text.trim()) return { page: null, problem: null };
  const page = Number(text);
  if (!Number.isInteger(page) || page < 0) return { page: null, problem: 'Bir sayfa numarası yaz' };
  if (page > max) return { page: null, problem: `Kitap ${max} sayfa` };
  return { page, problem: null };
}

type EditorProps<T> = { book: Book; item: T | null; onClose: () => void; onSaved?: (id: string) => void };

export function NoteSheet({
  book,
  note,
  visible,
  onClose,
  onSaved,
  footer,
}: {
  book: Book;
  note: Note | null;
  visible: boolean;
  onClose: () => void;
  // Told the id of a note just added, to place it in the journal.
  onSaved?: (id: string) => void;
  // More for the note where it is, such as moving it to another page.
  footer?: ReactNode;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={note ? 'Notu düzenle' : 'Not ekle'} subtitle={book.title}>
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
        label="Sayfa"
        value={page}
        onChangeText={(value) => setPageText(value.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder={`1–${book.pages}`}
        hint={parsed.problem ?? undefined}
        error={!!parsed.problem}
        maxLength={5}
      />
      <TextField
        label="Not"
        value={text}
        onChangeText={setText}
        placeholder="Aklına ne geldi?"
        multiline
        maxLength={1000}
        autoFocus={!note}
      />
      <ListRow
        bare
        title="Arkadaşlarımla paylaş"
        subtitle={
          shared
            ? 'Karşılıklı takipleştiğin arkadaşların bu sayfaya gelince görür'
            : note?.legacy
              ? 'Eski bir not. Açarsan arkadaşlarınla paylaşılır, açmazsan yalnızca sende kalır'
              : 'Yalnızca sen görürsün'
        }
        trailing={
          <Switch
            value={shared}
            onValueChange={setShared}
            accessibilityLabel="Arkadaşlarımla paylaş"
            trackColor={{ true: colors.accent, false: colors.border }}
            thumbColor={colors.surface}
            ios_backgroundColor={colors.border}
          />
        }
      />
      <Button
        label={note ? 'Kaydet' : 'Notu ekle'}
        disabled={!ready}
        onPress={() => {
          const savedId = saveNote(book.id, { id: note?.id, text: text.trim(), page: parsed.page ?? 0, shared });
          if (!note) onSaved?.(savedId);
          successFeedback();
          showToast(note ? 'Not güncellendi' : 'Not eklendi');
          onClose();
        }}
      />
      {note ? (
        <Button
          variant="quiet"
          label="Notu sil"
          onPress={async () => {
            if (await confirm('Not silinsin mi?', 'Bu not kalıcı olarak silinir.', 'Sil')) {
              deleteNote(book.id, note.id);
              showToast('Not silindi');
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
}: {
  book: Book;
  quote: Quote | null;
  visible: boolean;
  onClose: () => void;
  onSaved?: (id: string) => void;
  footer?: ReactNode;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={quote ? 'Alıntıyı düzenle' : 'Alıntı ekle'} subtitle={book.title}>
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
        showToast('Kamera izni verilmedi. Ayarlar’dan açabilirsin');
        return;
      }
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.7, allowsEditing: true };
    const result = camera
      ? await ImagePicker.launchCameraAsync(options).catch(() => null)
      : await ImagePicker.launchImageLibraryAsync(options);
    if (!result) {
      showToast('Bu cihazda kamera yok');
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
              accessibilityLabel="Fotoğrafı kaldır"
              onPress={() => setPhoto(undefined)}
              style={styles.photoRemove}
            >
              <Icon name="close" size={12} color="textOnAccent" strokeWidth={2.5} />
            </Pressable>
          </View>
        ) : null}
        <View style={styles.photoButtons}>
          <Chip label="Sayfanın fotoğrafı" icon="camera" selected={false} onPress={() => pick(true)} />
          <Chip label="Galeriden" icon="photo" selected={false} onPress={() => pick(false)} />
        </View>
      </View>
      {photo ? (
        <Text variant="caption" color="textMuted">
          Fotoğraf alıntının yanında saklanır. Metni otomatik okuma yakında; şimdilik altını çizdiğin satırı aşağıya yaz.
        </Text>
      ) : null}
      <TextField
        label="Alıntı"
        value={text}
        onChangeText={setText}
        placeholder="Altını çizdiğin satır"
        multiline
        maxLength={600}
      />
      <TextField
        label="Sayfa"
        value={page}
        onChangeText={(value) => setPageText(value.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        placeholder={`1–${book.pages}`}
        hint={parsed.problem ?? undefined}
        error={!!parsed.problem}
        maxLength={5}
      />
      <Button
        label={quote ? 'Kaydet' : 'Alıntıyı ekle'}
        disabled={!ready}
        onPress={() => {
          const savedId = saveQuote(book.id, { id: quote?.id, text: text.trim(), page: parsed.page ?? 0, photoUri: photo });
          if (!quote) onSaved?.(savedId);
          successFeedback();
          showToast(quote ? 'Alıntı güncellendi' : 'Alıntı eklendi');
          onClose();
        }}
      />
      {quote ? (
        <Button
          variant="quiet"
          label="Alıntıyı sil"
          onPress={async () => {
            if (await confirm('Alıntı silinsin mi?', 'Bu alıntı kalıcı olarak silinir.', 'Sil')) {
              deleteQuote(book.id, quote.id);
              showToast('Alıntı silindi');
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
}: {
  book: Book;
  visible: boolean;
  onClose: () => void;
  onFinished: () => void;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Kaçıncı sayfadasın?" subtitle={`${book.title} · ${book.pages} sayfa`}>
      {visible ? <PageForm book={book} onClose={onClose} onFinished={onFinished} /> : null}
    </Sheet>
  );
}

function PageForm({ book, onClose, onFinished }: { book: Book; onClose: () => void; onFinished: () => void }) {
  const [page, setPageText] = useState(String(book.page ?? 0));
  const [mood, setMood] = useState<ReadingMood | null>(null);

  const parsed = parsePage(page, book.pages);
  const value = parsed.page ?? 0;
  const step = (by: number) => setPageText(String(Math.max(0, Math.min(book.pages, value + by))));

  return (
    <>
      <TextField
        value={page}
        onChangeText={(text) => setPageText(text.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        style={styles.bigInput}
        hint={parsed.problem ?? `%${Math.round((value / book.pages) * 100)} tamamlandı`}
        error={!!parsed.problem}
        maxLength={5}
        selectTextOnFocus
      />
      <View style={styles.steps}>
        {[-10, 10, 25, 50].map((by) => (
          <Chip key={by} label={by > 0 ? `+${by}` : String(by)} selected={false} onPress={() => step(by)} />
        ))}
        <Chip label="Son sayfa" selected={false} onPress={() => setPageText(String(book.pages))} />
      </View>
      {/* Only a step forward is a reading, so only then is there a mood to keep. */}
      {value > (book.page ?? 0) ? <MoodPicker value={mood} onChange={setMood} /> : null}
      <Button
        label="Kaydet"
        disabled={parsed.page === null}
        onPress={() => {
          setPage(book.id, value, { mood: mood ?? undefined });
          onClose();
          if (value >= book.pages && book.status !== 'read') onFinished();
          else showToast(`Ayraç ${value}. sayfada`);
        }}
      />
    </>
  );
}

// The moment a book is finished: a little celebration and a rating.
export function FinishSheet({ book, visible, onClose }: { book: Book; visible: boolean; onClose: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title="Bitirdin mi? 🎉" subtitle={book.title}>
      {visible ? <FinishForm book={book} onClose={onClose} /> : null}
    </Sheet>
  );
}

function FinishForm({ book, onClose }: { book: Book; onClose: () => void }) {
  const [rating, setValue] = useState<number | undefined>(book.rating);

  return (
    <>
      <Text color="textSecondary">
        Son sayfaya geldin. Okudum olarak işaretlersen rafındaki yeri, takvimin ve yıl özetin güncellenir.
      </Text>
      <View style={styles.finishStars}>
        <StarRating value={rating} onChange={setValue} size={36} />
      </View>
      <Button
        label="Okudum olarak işaretle"
        onPress={() => {
          setStatus(book.id, 'read');
          setRating(book.id, rating);
          successFeedback();
          showToast('Tebrikler! Kitap “Okudum” rafına geçti');
          onClose();
        }}
      />
      <Button variant="quiet" label="Henüz değil" onPress={onClose} />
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
  bigInput: {
    ...typography.display,
    height: 72,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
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
