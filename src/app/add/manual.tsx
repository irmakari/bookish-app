import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BackButton, Button, Chip, Icon, ListGroup, ListRow, PageHeader, Screen, Sheet, showToast, Text, TextField } from '@/components/ui';
import { type Book, type BookFormat, catalogue, statusLabel } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { cropCoverPhoto } from '@/features/book/coverCrop';
import { dayLabel, FinishDateChoice } from '@/features/library/DayPicker';
import { addCustomBook, type Entry, newId, setStatus, useLibrary } from '@/features/library/libraryStore';
import { BookSpine } from '@/features/shelf/BookSpine';
import { todayIso } from '@/lib/dates';
import { successFeedback } from '@/lib/haptics';
import { finishFlow, useConfirmLeave } from '@/lib/navigation';
import { colors, isDarkColor, radii, spacing, themed } from '@/theme';

const spines = ['#8E2F2A', '#2E4A3B', '#1F2A36', '#C8A15A', '#5E8C8A', '#B5485D', '#3A2E4F', '#D9822B', '#E8E4DA', '#7D5A3C'];
const formats: { value: BookFormat; label: string }[] = [
  { value: 'pocket', label: 'Cep boy' },
  { value: 'standard', label: 'Normal' },
  { value: 'tall', label: 'Büyük boy' },
];
const statuses: Entry['status'][] = ['tbr', 'reading', 'read', 'dnf'];

export default function ManualAddScreen() {
  const params = useLocalSearchParams<{ coverUri?: string; spine?: string; title?: string }>();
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

  const pageCount = Number(pages);
  const yearNumber = Number(year);
  const problems = {
    title: !title.trim() ? 'Kitabın adını yaz' : null,
    author: !author.trim() ? 'Yazarı yaz' : null,
    pages: !pages ? 'Sayfa sayısı rafta kitabın kalınlığını belirler' : pageCount < 1 || pageCount > 5000 ? '1 ile 5000 arası' : null,
    // Next year's books are often printed this year.
    year: year && (yearNumber < 1000 || yearNumber > new Date().getFullYear() + 1) ? 'Geçerli bir yıl yaz' : null,
  };
  const valid = !Object.values(problems).some(Boolean);

  // The same book may already be in the catalogue under that title.
  const twin = title.trim().length > 2
    ? catalogue.find((book) => book.title.toLocaleLowerCase('tr-TR') === title.trim().toLocaleLowerCase('tr-TR'))
    : undefined;

  const draft: Book = {
    id: 'draft',
    title: title.trim() || 'Kitap adı',
    author: author.trim() || 'Yazar',
    pages: pageCount > 0 ? pageCount : 240,
    format,
    spine,
    ink: isDarkColor(spine) ? '#F4EDE2' : '#2A1F1A',
    spineStyle: 'plain',
    status: 'none',
    idleDays: 0,
    year: yearNumber || 0,
    publisher: publisher.trim(),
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
    title: 'Kitap eklenmedi',
    message: 'Çıkarsan yazdığın bilgiler kaybolur.',
    confirmLabel: 'Çık',
  });

  const save = () => {
    setTried(true);
    if (!valid) return;
    const id = newId('custom');
    addCustomBook({ ...draft, id }, status, finish);
    successFeedback();
    showToast('Rafına eklendi');
    allowLeave();
    finishFlow({ pathname: '/book/[id]', params: { id } });
  };

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton />
      <PageHeader style={styles.header} eyebrow="Elle ekle" title="Kitabın bilgileri" />

      <View style={styles.preview}>
        <Pressable accessibilityRole="button" accessibilityLabel="Kapak fotoğrafı seç" onPress={pick}>
          <BookCover book={draft} width={96} />
          <View style={styles.coverBadge}>
            <Icon name="camera" size={14} color="textOnAccent" />
          </View>
        </Pressable>
        <View style={styles.spinePreview}>
          <BookSpine book={draft} height={draft.format === 'pocket' ? 110 : draft.format === 'tall' ? 144 : 128} borrowed inert />
        </View>
        <Text variant="caption" color="textMuted" style={styles.previewNote}>
          {cover ? 'Kapak senin fotoğrafın. Değiştirmek için dokun.' : 'Kapak fotoğrafı eklemek için dokun.'} Sırt rafında böyle görünecek.
        </Text>
      </View>

      {twin ? (
        <View style={styles.twin}>
          <Text variant="bodyStrong">Bu kitap katalogda var</Text>
          <Text variant="small" color="textSecondary">
            {twin.title} · {twin.author}. Katalogdakini eklersen arkadaşlarınla aynı kitapta buluşursunuz.
          </Text>
          <Button
            variant="secondary"
            label={library.entries[twin.id] ? 'Rafında · Kitabı aç' : 'Katalogdakini ekle'}
            onPress={() => {
              if (!library.entries[twin.id]) {
                setStatus(twin.id, status, finish);
                showToast('Rafına eklendi');
              }
              allowLeave();
              finishFlow({ pathname: '/book/[id]', params: { id: twin.id } });
            }}
          />
        </View>
      ) : null}

      <TextField
        label="Kitap adı"
        value={title}
        onChangeText={setTitle}
        placeholder="Örn. Saatleri Ayarlama Enstitüsü"
        error={tried && !!problems.title}
        hint={tried ? (problems.title ?? undefined) : undefined}
        maxLength={120}
      />
      <TextField
        label="Yazar"
        value={author}
        onChangeText={setAuthor}
        placeholder="Örn. Ahmet Hamdi Tanpınar"
        error={tried && !!problems.author}
        hint={tried ? (problems.author ?? undefined) : undefined}
        maxLength={80}
      />
      <View style={styles.row}>
        <View style={styles.flex}>
          <TextField
            label="Sayfa"
            value={pages}
            onChangeText={(text) => setPages(text.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder="320"
            error={(tried || !!pages) && !!problems.pages && !!pages ? true : tried && !!problems.pages}
            hint={tried || pages ? (problems.pages ?? undefined) : undefined}
            maxLength={4}
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label="Yıl (isteğe bağlı)"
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
        label="Yayınevi (isteğe bağlı)"
        value={publisher}
        onChangeText={setPublisher}
        placeholder="Örn. Dergâh Yayınları"
        maxLength={60}
      />

      <View style={styles.group}>
        <Text variant="label" color="textSecondary">
          Boy
        </Text>
        <View style={styles.chips}>
          {formats.map((option) => (
            <Chip key={option.value} label={option.label} selected={format === option.value} onPress={() => setFormat(option.value)} />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <Text variant="label" color="textSecondary">
          Sırt rengi
        </Text>
        <View style={styles.swatches}>
          {(photoSpine ? [photoSpine, ...spines.filter((color) => color !== photoSpine)] : spines).map((color) => (
            <Pressable
              key={color}
              accessibilityRole="button"
              accessibilityLabel={color === photoSpine ? 'Sırt rengi: kapaktaki renk' : 'Sırt rengi'}
              accessibilityState={{ selected: spine === color }}
              onPress={() => setSpine(color)}
              style={[styles.swatch, { backgroundColor: color }, spine === color && styles.swatchOn]}
            />
          ))}
        </View>
      </View>

      <View style={styles.group}>
        <Text variant="label" color="textSecondary">
          Rafta nereye?
        </Text>
        <View style={styles.chips}>
          {statuses.map((value) => (
            <Chip key={value} label={statusLabel[value]} selected={status === value} onPress={() => setStatusValue(value)} />
          ))}
        </View>
      </View>

      {status === 'read' ? (
        <ListGroup>
          <ListRow
            leading="calendar"
            title="Bitirdiğin gün"
            subtitle={finishedAt ? (finishedAt === todayIso() ? 'Bugün' : dayLabel(finishedAt)) : 'Hatırlamıyorum · yıllık sayılara girmez'}
            onPress={() => setAskingDate(true)}
          />
        </ListGroup>
      ) : null}

      <Button label="Rafıma ekle" onPress={save} />
      <Sheet visible={askingDate} onClose={() => setAskingDate(false)} title="Ne zaman bitirdin?">
        <FinishDateChoice
          onPick={(date) => {
            setFinishedAt(date);
            setAskingDate(false);
          }}
        />
      </Sheet>
      {tried && !valid ? (
        <Text variant="caption" color="danger" align="center">
          Eksik bilgileri tamamla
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
  previewNote: {
    flex: 1,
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
    gap: spacing.md,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  swatchOn: {
    borderWidth: 3,
    borderColor: colors.text,
  },
}));
