import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, Text as RNText, useWindowDimensions, View } from 'react-native';

import { Button, Chip, EmptyState, IconButton, Screen, Section, TopBar } from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import { useFeedState } from '@/features/feed/feedStore';
import { buildJournal } from '@/features/journal/journalModel';
import { JournalPage } from '@/features/journal/JournalPage';
import { type Entry, useLibrary } from '@/features/library/libraryStore';
import { shareCard } from '@/features/share/shareImage';
import { goBack } from '@/lib/navigation';
import { fonts, radii, spacing, themed } from '@/theme';

// One editor for every picture a reader shares from a book: a story-sized
// card from one of a few templates (a quote, a note, their review, a piece
// of the book's journal), in a choice of backgrounds and lettering. The
// picture is made by shareCard (shareImage.ts), like the painting card.
//
// Opened with the book and, to start on something, the template and the
// quote, note or journal page.

type Template = 'quote' | 'note' | 'review' | 'journal';
type Look = 'book' | 'paper' | 'night' | 'kraft';
type Face = 'serif' | 'sans' | 'hand';

const TEMPLATES: { value: Template; label: string }[] = [
  { value: 'quote', label: 'Alıntı' },
  { value: 'note', label: 'Not' },
  { value: 'review', label: 'İnceleme' },
  { value: 'journal', label: 'Defter' },
];

const LOOKS: { value: Look; label: string }[] = [
  { value: 'book', label: 'Kitabın rengi' },
  { value: 'paper', label: 'Kâğıt' },
  { value: 'night', label: 'Gece' },
  { value: 'kraft', label: 'Kraft' },
];

const FACES: { value: Face; label: string }[] = [
  { value: 'serif', label: 'Klasik' },
  { value: 'sans', label: 'Sade' },
  { value: 'hand', label: 'El yazısı' },
];

// What there is to share from this book, template by template.
function sources(book: Book, entry: Entry | undefined, review: string | undefined) {
  const journal = buildJournal(book, entry);
  return {
    quotes: entry?.quotes ?? [],
    notes: [...(entry?.notes ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    rating: entry?.rating ?? 0,
    review,
    finished: entry?.status === 'read',
    journal,
    // Journal pages with something of the reader's own on them. Friends'
    // post-its stay off the card: their words are not the reader's to share.
    pages: journal.pages
      .map((items, index) => ({ items: items.filter((item) => item.kind !== 'postit'), index }))
      .filter((page) => page.items.length > 0),
  };
}

export default function ShareCardScreen() {
  const params = useLocalSearchParams<{ bookId: string; template?: Template; quoteId?: string; noteId?: string; page?: string }>();
  const library = useLibrary();
  const social = useFeedState();
  const book = bookById(params.bookId);
  const entry = library.entries[params.bookId];
  // The reader's own review of the book, if they wrote one in a post.
  const review = social.posts.find(
    (item) => item.kind === 'finished' && item.friend.id === social.userId && item.book.id === params.bookId,
  );
  const reviewText = review && review.kind === 'finished' ? review.review : undefined;
  const have = book ? sources(book, entry, reviewText) : undefined;
  const available = TEMPLATES.filter(({ value }) =>
    !have
      ? false
      : value === 'quote'
        ? have.quotes.length > 0
        : value === 'note'
          ? have.notes.length > 0
          : value === 'review'
            ? have.finished || have.rating > 0 || !!have.review
            : have.pages.length > 0,
  );

  // The template picked here, for the book it was picked for: the screen may
  // be opened again for another book.
  const [picked, setPicked] = useState<{ bookId: string; template: Template } | null>(null);
  const template = picked?.bookId === params.bookId ? picked.template : (params.template ?? available[0]?.value ?? 'quote');
  const setTemplate = (next: Template) => setPicked({ bookId: params.bookId, template: next });
  const [quoteId, setQuoteId] = useState(params.quoteId);
  const [noteId, setNoteId] = useState(params.noteId);
  const [page, setPage] = useState(params.page ? Number(params.page) : undefined);
  const [look, setLook] = useState<Look>('book');
  const [face, setFace] = useState<Face>('serif');
  const [busy, setBusy] = useState(false);
  const card = useRef<View>(null);
  const screen = useWindowDimensions();
  const width = Math.min(screen.width - spacing.screen * 2, 300);
  const height = width * (16 / 9);

  if (!book || !have || available.length === 0) {
    return (
      <Screen>
        <EmptyState
          title="Paylaşacak bir şey yok."
          body="Bu kitaba alıntı ya da not ekleyince buradan paylaşabilirsin."
          action={{ label: 'Geri dön', onPress: () => goBack() }}
        />
      </Screen>
    );
  }

  const shown = available.some((option) => option.value === template) ? template : available[0].value;
  const quote = have.quotes.find((q) => q.id === quoteId) ?? have.quotes[0];
  const note = have.notes.find((n) => n.id === noteId) ?? have.notes[0];
  const journalPage = have.pages.find((p) => p.index === page) ?? have.pages[0];

  const palette = {
    book: { background: book.spine, ink: book.ink },
    paper: { background: '#F4EDE2', ink: '#2A1F1A' },
    night: { background: '#1C1411', ink: '#F1E7DA' },
    kraft: { background: '#C8A27A', ink: '#2A1F1A' },
  }[look];
  const fontFamily = face === 'serif' ? fonts.serifItalic : face === 'sans' ? fonts.sansMedium : fonts.hand;
  const sized = (text: string) => {
    const base = face === 'hand' ? 30 : 24;
    return text.length > 180 ? base * 0.75 : text.length > 100 ? base * 0.88 : base;
  };

  const share = async () => {
    setBusy(true);
    try {
      await shareCard(card, { title: 'Paylaş', fileName: `bookish-${book.id}-${shown}` });
    } finally {
      setBusy(false);
    }
  };

  const foot = (extra?: string) => (
    <View style={styles.foot}>
      <View style={[styles.rule, { backgroundColor: palette.ink }]} />
      <RNText style={[styles.title, { color: palette.ink }]}>{book.title}</RNText>
      <RNText style={[styles.author, { color: palette.ink }]}>
        {book.author}
        {extra ? ` · ${extra}` : ''}
      </RNText>
      <RNText style={[styles.brand, { color: palette.ink }]}>bookish</RNText>
    </View>
  );

  const body = (() => {
    if (shown === 'quote' && quote) {
      const size = sized(quote.text);
      return (
        <>
          <RNText style={[styles.mark, { color: palette.ink }]}>“</RNText>
          <RNText style={{ color: palette.ink, fontFamily, fontSize: size, lineHeight: size * 1.35 }}>{quote.text}</RNText>
          {foot(quote.page ? `s. ${quote.page}` : undefined)}
        </>
      );
    }
    if (shown === 'note' && note) {
      const size = sized(note.text);
      return (
        <>
          <RNText style={[styles.kicker, { color: palette.ink }]}>{note.page ? `Notum · s. ${note.page}` : 'Notum'}</RNText>
          <RNText style={{ color: palette.ink, fontFamily, fontSize: size, lineHeight: size * 1.35 }}>{note.text}</RNText>
          {foot()}
        </>
      );
    }
    if (shown === 'review') {
      const text = have.review ?? '';
      const size = text ? sized(text) * 0.9 : 0;
      return (
        <>
          <RNText style={[styles.kicker, { color: palette.ink }]}>{have.finished ? 'Bitirdim' : 'Okuyorum'}</RNText>
          {have.rating ? (
            <RNText style={[styles.stars, { color: palette.ink }]} accessibilityLabel={`${have.rating} yıldız`}>
              {'★'.repeat(have.rating)}
              <RNText style={styles.starsOff}>{'★'.repeat(5 - have.rating)}</RNText>
            </RNText>
          ) : null}
          {text ? <RNText style={{ color: palette.ink, fontFamily, fontSize: size, lineHeight: size * 1.35 }}>{text}</RNText> : null}
          {foot()}
        </>
      );
    }
    if (shown === 'journal' && journalPage) {
      const pageWidth = width - 56;
      return (
        <>
          <View style={[styles.journal, { width: pageWidth }]}>
            <JournalPage book={book} items={journalPage.items} paper={have.journal.paper} width={pageWidth} />
          </View>
          {foot(`defterimden, ${journalPage.index + 1}. sayfa`)}
        </>
      );
    }
    return null;
  })();

  return (
    <Screen scroll contentStyle={styles.content} edges={['top', 'bottom']}>
      <TopBar
        left={<IconButton plain icon="close" label="Kapat" onPress={() => goBack()} />}
        title="Paylaş"
        subtitle={book.title}
      />

      {available.length > 1 ? (
        <View style={styles.chips}>
          {available.map((option) => (
            <Chip key={option.value} label={option.label} selected={shown === option.value} onPress={() => setTemplate(option.value)} />
          ))}
        </View>
      ) : null}

      <View style={styles.stage}>
        <View
          ref={card}
          collapsable={false}
          style={[
            styles.card,
            shown === 'journal' && styles.cardJournal,
            { width, height, backgroundColor: palette.background },
          ]}
        >
          {body}
        </View>
      </View>

      {/* Which one, when there are several. */}
      {shown === 'quote' && have.quotes.length > 1 ? (
        <Picker
          options={have.quotes.map((q) => ({ id: q.id, label: q.page ? `s. ${q.page}` : q.text.slice(0, 18) }))}
          value={quote?.id}
          onChange={setQuoteId}
        />
      ) : null}
      {shown === 'note' && have.notes.length > 1 ? (
        <Picker
          options={have.notes.map((n) => ({ id: n.id, label: n.page ? `s. ${n.page}` : n.text.slice(0, 18) }))}
          value={note?.id}
          onChange={setNoteId}
        />
      ) : null}
      {shown === 'journal' && have.pages.length > 1 ? (
        <Picker
          options={have.pages.map((p) => ({ id: String(p.index), label: `${p.index + 1}. sayfa` }))}
          value={journalPage ? String(journalPage.index) : undefined}
          onChange={(id) => setPage(Number(id))}
        />
      ) : null}

      <Section title="Arka plan">
        <View style={styles.chips}>
          {LOOKS.map((option) => (
            <Chip key={option.value} label={option.label} selected={look === option.value} onPress={() => setLook(option.value)} />
          ))}
        </View>
      </Section>
      {shown === 'journal' ? null : (
        <Section title="Yazı">
          <View style={styles.chips}>
            {FACES.map((option) => (
              <Chip key={option.value} label={option.label} selected={face === option.value} onPress={() => setFace(option.value)} />
            ))}
          </View>
        </Section>
      )}

      <Button label="Görsel olarak paylaş" loading={busy} onPress={share} />
      {shown === 'quote' && quote ? (
        <Button
          variant="secondary"
          label="Akışta paylaş"
          onPress={() => router.replace({ pathname: '/compose', params: { kind: 'quote', bookId: book.id, quoteId: quote.id } })}
        />
      ) : null}
    </Screen>
  );
}

function Picker({ options, value, onChange }: { options: { id: string; label: string }[]; value?: string; onChange: (id: string) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.picker} contentContainerStyle={styles.pickerRow}>
      {options.map((option) => (
        <Chip key={option.id} label={option.label} selected={value === option.id} onPress={() => onChange(option.id)} />
      ))}
    </ScrollView>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  stage: {
    alignItems: 'center',
  },
  card: {
    borderRadius: radii.control,
    padding: 28,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardJournal: {
    justifyContent: 'flex-start',
    alignItems: 'center',
  },
  journal: {
    borderRadius: 6,
    overflow: 'hidden',
  },
  mark: {
    fontFamily: fonts.serifBold,
    fontSize: 80,
    lineHeight: 80,
    opacity: 0.5,
    marginBottom: -24,
  },
  kicker: {
    fontFamily: fonts.sansStrong,
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    opacity: 0.75,
    marginBottom: 12,
  },
  stars: {
    fontSize: 30,
    letterSpacing: 4,
    marginBottom: 16,
  },
  starsOff: {
    opacity: 0.25,
  },
  foot: {
    position: 'absolute',
    left: 28,
    right: 28,
    bottom: 28,
    gap: 4,
  },
  rule: {
    width: 24,
    height: 1.5,
    opacity: 0.7,
    marginBottom: 8,
  },
  title: {
    fontFamily: fonts.serifBold,
    fontSize: 16,
  },
  author: {
    fontFamily: fonts.sansMedium,
    fontSize: 12,
    opacity: 0.85,
  },
  brand: {
    fontFamily: fonts.hand,
    fontSize: 18,
    opacity: 0.7,
    marginTop: 10,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  picker: {
    flexGrow: 0,
    marginHorizontal: -spacing.screen,
  },
  pickerRow: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
}));
