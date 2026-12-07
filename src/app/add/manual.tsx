import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, Chip, Icon, ListGroup, ListRow, PageHeader, Screen, Sheet, showToast, Text, TextField } from '@/components/ui';
import { type Book, type BookFormat, catalogue, statusLabel } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { cropCoverPhoto } from '@/features/book/coverCrop';
import { spineColours } from '@/features/book/spineColours';
import { guessPuzzleKind } from '@/features/hobby/hobby';
import { puzzleDetails, puzzleForm, PuzzleFields, type PuzzleForm } from '@/features/hobby/PuzzleFields';
import { dayLabel, FinishDateChoice } from '@/features/library/DayPicker';
import { addCustomBook, type Entry, myBooks, newId, setHobby, setOwnCover, setStatus, useLibrary } from '@/features/library/libraryStore';
import { BookSpine } from '@/features/shelf/BookSpine';
import { bookProblems } from '@/lib/bookForm';
import { findTwin } from '@/lib/bookMatch';
import { todayIso } from '@/lib/dates';
import { successFeedback } from '@/lib/haptics';
import { finishFlow, useConfirmLeave } from '@/lib/navigation';
import { colors, isDarkColor, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

const spines = spineColours;
const formats: BookFormat[] = ['pocket', 'standard', 'tall'];
const statuses: Entry['status'][] = ['tbr', 'reading', 'read', 'dnf'];

export default function ManualAddScreen() {
  // From the scanner when the ISBN found nothing: kept with the book.
  // `puzzle`: from "Bulmaca kitabı ekle", a puzzle book for the hobby shelf.
  const params = useLocalSearchParams<{ coverUri?: string; spine?: string; title?: string; isbn?: string; puzzle?: string }>();
  const hobby = params.puzzle === '1';
  const library = useLibrary();
  const [title, setTitle] = useState(params.title ?? '');
  const [author, setAuthor] = useState('');
  const [pages, setPages] = useState('');
  const [publisher, setPublisher] = useState('');
  const [year, setYear] = useState('');
  const [format, setFormat] = useState<BookFormat>('standard');
  // The cover photo's own colour, offered first and picked by default.
  const [photoSpine, setPhotoSpine] = useState<string | undefined>(params.spine);
  const [spine, setSpine] = useState(params.spine ?? spines[0]);
  const [status, setStatusValue] = useState<Entry['status']>('tbr');
  // For a book added as read: the day it was finished, or null if forgotten.
  const [finishedAt, setFinishedAt] = useState<string | null>(todayIso());
  const [askingDate, setAskingDate] = useState(false);
  const finish = status === 'read' ? { finishedAt } : {};
  const [cover, setCover] = useState<string | undefined>(params.coverUri);
  const [tried, setTried] = useState(false);
  // A puzzle book: its kind follows the title until one is picked. It has
  // puzzles instead of pages, and an author only if the reader gives one.
  const [puzzle, setPuzzle] = useState<PuzzleForm>(() => puzzleForm(params.title ?? ''));
  const [kindPicked, setKindPicked] = useState(false);
  const guessedKind = guessPuzzleKind(title);
  const puzzleNow: PuzzleForm = kindPicked ? puzzle : { ...puzzle, kind: guessedKind ?? puzzle.kind };
  const puzzleSave = hobby ? puzzleDetails(puzzleNow) : null;

  const pageCount = Number(pages);
  const yearNumber = Number(year);
  const found = bookProblems({ title, author, pages, year });
  const problems = {
    title: found.title ? t().manual.titleMissing : null,
    author: found.author && !hobby ? t().manual.authorMissing : null,
    pages: hobby ? null : found.pages === 'missing' ? t().manual.pagesMissing : found.pages ? t().manual.pagesRange : null,
    year: found.year ? t().manual.yearInvalid : null,
  };
  const valid = !Object.values(problems).some(Boolean) && (!hobby || !!puzzleSave);

  // The same book may already be on the shelf, or in the catalogue, under
  // that title (and author, once one is typed): the shelf is looked at first.
  const twin = findTwin([...myBooks(), ...catalogue], title, author);
  const twinOwned = !!twin && !!library.entries[twin.id];

  const draft: Book = {
    id: 'draft',
    title: title.trim() || t().manual.titleDraft,
    author: author.trim() || t().manual.authorDraft,
    pages: pageCount > 0 ? pageCount : 240,
    format,
    spine,
    ink: isDarkColor(spine) ? '#F4EDE2' : '#2A1F1A',
    spineStyle: 'plain',
    status: 'none',
    idleDays: 0,
    year: yearNumber || 0,
    publisher: publisher.trim(),
    isbn: params.isbn,
    coverUri: cover,
  };

  const pick = async () => {
    // No system crop: on iOS it is always square. Our own crop page follows.
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (result.canceled || !result.assets[0]) return;
    const prepared = await cropCoverPhoto(result.assets[0].uri);
    if (!prepared) return;
    setCover(prepared.uri);
    // Follow the new cover unless a colour was chosen by hand.
    if (spine === photoSpine || spine === spines[0]) setSpine(prepared.spine);
    setPhotoSpine(prepared.spine);
  };

  // A half-filled form is not thrown away by a stray swipe.
  const typed =
    title.trim() !== (params.title ?? '').trim() || !!author.trim() || !!pages || !!publisher.trim() || !!year || cover !== params.coverUri;
  const allowLeave = useConfirmLeave(typed, {
    title: t().manual.leaveTitle,
    message: t().manual.leaveBody,
    confirmLabel: t().manual.leave,
  });

  const save = () => {
    setTried(true);
    if (!valid) return;
    const id = newId('custom');
    if (puzzleSave) {
      // No placeholder author, and as many pages as puzzles: the catalogue
      // needs a number there.
      addCustomBook({ ...draft, id, author: author.trim(), pages: puzzleSave.puzzles }, 'reading');
      setHobby(id, puzzleSave);
    } else {
      addCustomBook({ ...draft, id }, status, finish);
    }
    successFeedback();
    showToast(puzzleSave ? t().hobby.added : t().book.added);
    allowLeave();
    finishFlow({ pathname: '/book/[id]', params: { id } });
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow={hobby ? t().add.puzzle : t().add.manual} title={t().manual.title} />
      {params.isbn ? (
        <Text variant="caption" color="textMuted">
          ISBN {params.isbn}
        </Text>
      ) : null}

      <View style={styles.preview}>
        <Pressable accessibilityRole="button" accessibilityLabel={t().manual.pickCover} onPress={pick}>
          <BookCover book={draft} width={96} />
          <View style={styles.coverBadge}>
            <Icon name="camera" size={14} color="textOnAccent" />
          </View>
        </Pressable>
        <View style={styles.spinePreview}>
          <BookSpine book={draft} height={draft.format === 'pocket' ? 110 : draft.format === 'tall' ? 144 : 128} borrowed inert />
        </View>
        {/* The spine's colour beside the spine, so a pick shows at once. */}
        <View style={styles.previewSide}>
          <Text variant="label" color="textSecondary">
            {t().manual.spine}
          </Text>
          <View style={styles.swatches}>
            {(photoSpine ? [photoSpine, ...spines.filter((color) => color !== photoSpine)] : spines).map((color) => (
              <Pressable
                key={color}
                accessibilityRole="button"
                accessibilityLabel={color === photoSpine ? t().manual.spineFromCover : t().manual.spine}
                accessibilityState={{ selected: spine === color }}
                onPress={() => setSpine(color)}
                hitSlop={4}
                style={[styles.swatch, { backgroundColor: color }, spine === color && styles.swatchOn]}
              />
            ))}
          </View>
          <Text variant="caption" color="textMuted">
            {cover ? t().manual.coverIsYours : t().manual.coverTap}
          </Text>
        </View>
      </View>


      <TextField
        label={t().manual.bookTitle}
        value={title}
        onChangeText={setTitle}
        placeholder={hobby ? t().hobby.titlePlaceholder : t().manual.titlePlaceholder}
        error={tried && !!problems.title}
        hint={tried ? (problems.title ?? undefined) : undefined}
        maxLength={120}
      />
      {twin ? (
        <View style={styles.twin}>
          <Text variant="bodyStrong">{twinOwned ? t().manual.onShelf : t().manual.inCatalog}</Text>
          <Text variant="small" color="textSecondary">
            {twinOwned ? t().manual.onShelfBody(twin.title, twin.author) : t().manual.inCatalogBody(twin.title, twin.author)}
          </Text>
          <Button
            variant="secondary"
            label={twinOwned ? t().manual.onShelfOpen : t().manual.addCatalog}
            onPress={() => {
              if (!twinOwned) {
                if (hobby && !puzzleSave) {
                  setTried(true);
                  return;
                }
                if (puzzleSave) setHobby(twin.id, puzzleSave);
                else setStatus(twin.id, status, finish);
                // The reader's own photo of their copy goes with it.
                if (cover && cover !== twin.coverUri) setOwnCover(twin.id, { uri: cover, spine });
                showToast(t().book.added);
              }
              allowLeave();
              finishFlow({ pathname: '/book/[id]', params: { id: twin.id } });
            }}
          />
        </View>
      ) : null}
      <TextField
        label={hobby ? t().hobby.authorOptional : t().manual.author}
        value={author}
        onChangeText={setAuthor}
        placeholder={t().manual.authorPlaceholder}
        error={tried && !!problems.author}
        hint={tried ? (problems.author ?? undefined) : undefined}
        maxLength={80}
      />
      <View style={styles.row}>
        {hobby ? null : (
          <View style={styles.flex}>
            <TextField
              label={t().manual.pages}
              value={pages}
              onChangeText={(text) => setPages(text.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              placeholder="320"
              error={!!problems.pages && (tried || !!pages)}
              hint={tried || pages ? (problems.pages ?? undefined) : undefined}
              maxLength={4}
            />
          </View>
        )}
        <View style={styles.flex}>
          <TextField
            label={t().manual.year}
            value={year}
            onChangeText={(text) => setYear(text.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder="1961"
            error={!!problems.year}
            hint={problems.year ?? undefined}
            maxLength={4}
          />
        </View>
      </View>
      <TextField
        label={t().manual.publisher}
        value={publisher}
        onChangeText={setPublisher}
        placeholder={t().manual.publisherPlaceholder}
        maxLength={60}
      />

      <View style={styles.group}>
        <Text variant="label" color="textSecondary">
          {t().manual.size}
        </Text>
        <View style={styles.chips}>
          {formats.map((option) => (
            <Chip key={option} label={t().manual[option]} selected={format === option} onPress={() => setFormat(option)} />
          ))}
        </View>
      </View>

      {hobby ? (
        <PuzzleFields
          form={puzzleNow}
          onChange={(next) => {
            if (next.kind !== puzzleNow.kind) setKindPicked(true);
            setPuzzle(next);
          }}
          tried={tried}
        />
      ) : (
        <View style={styles.group}>
          <Text variant="label" color="textSecondary">
            {t().manual.where}
          </Text>
          <View style={styles.chips}>
            {statuses.map((value) => (
              <Chip key={value} label={statusLabel[value]} selected={status === value} onPress={() => setStatusValue(value)} />
            ))}
          </View>
        </View>
      )}

      {status === 'read' && !hobby ? (
        <ListGroup>
          <ListRow
            leading="calendar"
            title={t().manual.finishedDay}
            subtitle={finishedAt ? (finishedAt === todayIso() ? t().manual.today : dayLabel(finishedAt)) : t().manual.undated}
            onPress={() => setAskingDate(true)}
          />
        </ListGroup>
      ) : null}

      <Button label={hobby ? t().hobby.add : t().book.addToShelf} onPress={save} />
      <Sheet visible={askingDate} onClose={() => setAskingDate(false)} title={t().book.whenFinished}>
        <FinishDateChoice
          onPick={(date) => {
            setFinishedAt(date);
            setAskingDate(false);
          }}
        />
      </Sheet>
      {tried && !valid ? (
        <Text variant="caption" color="danger" align="center">
          {t().manual.fillMissing}
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  header: {
    marginTop: -spacing.md,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.highlight,
  },
  coverBadge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinePreview: {
    justifyContent: 'flex-end',
  },
  previewSide: {
    flex: 1,
    alignSelf: 'stretch',
    gap: spacing.sm,
  },
  twin: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
  group: {
    gap: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  swatch: {
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  swatchOn: {
    borderWidth: 2.5,
    borderColor: colors.text,
  },
}));
