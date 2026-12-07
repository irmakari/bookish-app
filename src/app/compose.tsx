import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  BackButton,
  Button,
  Chip,
  Icon,
  Screen,
  SearchField,
  Section,
  Sheet,
  showToast,
  StarRating,
  Text,
  TextField,
  TopBar,
} from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import type { FeedItem } from '@/data/feed';
import { BookCover } from '@/features/book/BookCover';
import { FeedCard } from '@/features/feed/FeedCard';
import { editPost, me, postById, publish } from '@/features/feed/feedStore';
import { myBooks, setPage, setRating, useLibrary } from '@/features/library/libraryStore';
import { hasBlockedWord } from '@/lib/contentFilter';
import { successFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { fold } from '@/lib/turkish';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

type Kind = 'quote' | 'review' | 'update';

const kinds: Kind[] = ['quote', 'review', 'update'];

export default function ComposeScreen() {
  const params = useLocalSearchParams<{ kind?: Kind; bookId?: string; quoteId?: string; editId?: string }>();
  const library = useLibrary();
  // Editing one of the reader's posts: its kind and book stay, its words,
  // page and stars can change.
  const [editing] = useState(() => (params.editId ? original(params.editId) : undefined));
  const startBook = editing?.book ?? (params.bookId ? bookById(params.bookId) : undefined);
  const startQuote = params.quoteId
    ? library.entries[params.bookId ?? '']?.quotes.find((q) => q.id === params.quoteId)
    : undefined;
  const startText = editing?.text ?? startQuote?.text ?? '';
  const startPage = editing ? (editing.page ? String(editing.page) : '') : startQuote ? String(startQuote.page) : '';

  const [kind, setKind] = useState<Kind>(editing?.kind ?? params.kind ?? 'quote');
  const [bookId, setBookId] = useState<string | undefined>(startBook?.id);
  const [picking, setPicking] = useState(false);
  const [text, setText] = useState(startText);
  const [page, setPageText] = useState(startPage);
  const [rating, setRatingValue] = useState<number | undefined>(editing ? editing.rating : startBook?.rating);
  const book = bookId ? bookById(bookId) : undefined;

  const pageNumber = page ? Number(page) : book?.page ?? 0;
  const pageProblem = book && page && Number(page) > book.pages ? t().compose.tooManyPages(book.pages) : null;

  const unchanged =
    !!editing && text.trim() === startText.trim() && page === startPage && rating === editing.rating;

  const problem = !book
    ? t().compose.pickBook
    : kind === 'quote' && !text.trim()
      ? t().compose.writeQuote
      : kind === 'review' && !rating
        ? t().compose.rate
        : kind === 'update' && !text.trim()
          ? t().compose.writeThought
          : pageProblem ??
            (unchanged ? t().compose.unchanged : null);

  // What the post will look like in friends' feeds.
  const preview: FeedItem | null = useMemo(() => {
    if (!book) return null;
    const base = editing
      ? { id: 'preview', friend: me(), when: editing.when, likes: 0, comments: 0, edited: editing.edited || !unchanged }
      : { id: 'preview', friend: me(), when: t().time.now, likes: 0, comments: 0 };
    if (kind === 'quote') return { ...base, kind: 'quote', book, page: pageNumber, quote: text || '…' };
    if (kind === 'review') return { ...base, kind: 'finished', book, rating: rating ?? 0, review: text };
    return { ...base, kind: 'update', book, page: pageNumber, text: text || '…' };
  }, [book, kind, pageNumber, text, rating, editing, unchanged]);

  // Whatever was written is lost on leaving, so leaving asks first.
  const allowLeave = useConfirmLeave(
    text.trim() !== startText.trim() || (!!editing && (page !== startPage || rating !== editing.rating)),
    {
      title: editing ? t().compose.editLeaveTitle : t().compose.leaveTitle,
      message: editing ? t().compose.editLeaveBody : t().compose.leaveBody,
      confirmLabel: t().manual.leave,
    },
  );

  const share = () => {
    if (!book || problem) return;
    if (hasBlockedWord(text)) return showToast(t().common.notAllowed);
    allowLeave();
    if (editing) {
      editPost(editing.id, { text: text.trim(), page: kind === 'review' ? undefined : pageNumber, rating });
      if (kind === 'review' && library.entries[book.id] && rating !== book.rating) setRating(book.id, rating);
      successFeedback();
      showToast(t().compose.saved);
      goBack('/feed');
      return;
    }
    if (kind === 'quote') publish({ kind, book, page: pageNumber, quote: text.trim() });
    if (kind === 'review') {
      publish({ kind, book, rating: rating ?? 0, review: text.trim() });
      setRating(book.id, rating);
    }
    if (kind === 'update') {
      publish({ kind, book, page: pageNumber, text: text.trim() });
      if (library.entries[book.id] && pageNumber !== book.page) setPage(book.id, pageNumber);
    }
    successFeedback();
    showToast(t().compose.shared);
    if (router.canGoBack()) router.back();
    router.navigate('/feed');
  };

  return (
    <View style={styles.root}>
      <Screen scroll contentStyle={styles.content}>
        <TopBar left={<BackButton onPress={() => goBack('/feed')} />} title={editing ? t().compose.editTitle : t().feed.newPost} />

        {editing ? null : (
          <View style={styles.kinds}>
            {kinds.map((option) => (
              <Chip key={option} label={t().compose.kinds[option]} selected={kind === option} onPress={() => setKind(option)} />
            ))}
          </View>
        )}

        <Pressable
          accessibilityRole="button"
          // A post stays about the book it was shared for.
          disabled={!!editing}
          onPress={() => setPicking(true)}
          style={({ pressed }) => [styles.bookPick, pressed && styles.pressed]}
        >
          {book ? (
            <>
              <BookCover book={book} width={44} />
              <View style={styles.flex}>
                <Text variant="bookTitleSmall" numberOfLines={1}>
                  {book.title}
                </Text>
                <Text variant="small" color="textSecondary" numberOfLines={1}>
                  {book.author}
                </Text>
              </View>
              {editing ? null : (
                <Text variant="label" color="textSecondary">
                  {t().compose.change}
                </Text>
              )}
            </>
          ) : (
            <>
              <View style={styles.bookPlaceholder}>
                <Icon name="book" size={20} color="textMuted" />
              </View>
              <Text variant="bodyStrong" style={styles.flex}>
                {t().compose.whichBook}
              </Text>
              <Icon name="chevronRight" size={18} color="textMuted" />
            </>
          )}
        </Pressable>

        {kind === 'review' ? (
          <View style={styles.stars}>
            <StarRating value={rating} onChange={setRatingValue} size={34} />
          </View>
        ) : null}

        <TextField
          label={kind === 'quote' ? t().compose.quote : kind === 'review' ? t().compose.review : t().compose.update}
          value={text}
          onChangeText={setText}
          placeholder={
            kind === 'quote'
              ? t().compose.quotePlaceholder
              : kind === 'review'
                ? t().compose.reviewPlaceholder
                : t().compose.updatePlaceholder
          }
          multiline
          maxLength={kind === 'quote' ? 600 : 1500}
        />
        {kind !== 'review' ? (
          <TextField
            label={t().compose.page}
            value={page}
            onChangeText={(value) => setPageText(value.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder={book?.page ? String(book.page) : t().compose.pageExample}
            hint={pageProblem ?? t().compose.pageHint}
            error={!!pageProblem}
            maxLength={5}
          />
        ) : null}

        {/* Sharing comes before the preview, so it is in reach without scrolling past a large card. */}
        <Button label={editing ? t().compose.save : t().compose.share} disabled={!!problem} onPress={share} />
        {problem ? (
          <Text variant="caption" color="textMuted" align="center">
            {problem}
          </Text>
        ) : null}

        {preview ? (
          <Section title={t().compose.preview}>
            <View pointerEvents="none">
              <FeedCard item={preview} detail />
            </View>
          </Section>
        ) : null}
      </Screen>

      <BookPicker
        visible={picking}
        onClose={() => setPicking(false)}
        onPick={(picked) => {
          setBookId(picked.id);
          setRatingValue(picked.rating);
          setPicking(false);
        }}
      />
    </View>
  );
}

// What a post said when the reader opened it to edit, in the form's terms.
function original(id: string) {
  const item = postById(id);
  if (!item || item.kind === 'shelf' || item.kind === 'postit' || item.kind === 'started' || item.kind === 'planner') return undefined;
  const common = { id, book: item.book, when: item.when, edited: !!item.edited };
  switch (item.kind) {
    case 'quote':
      return { ...common, kind: 'quote' as const, text: item.quote, page: item.page, rating: undefined };
    case 'update':
      return { ...common, kind: 'update' as const, text: item.text, page: item.page, rating: undefined };
    case 'finished':
      return { ...common, kind: 'review' as const, text: item.review, page: 0, rating: item.rating || undefined };
  }
}

// The reader's own books to pick from, searchable.
function BookPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (book: Book) => void }) {
  useLibrary();
  const [query, setQuery] = useState('');
  const needle = fold(query.trim());
  const order = { reading: 0, read: 1, tbr: 2, dnf: 3, none: 4 };
  const books = myBooks()
    .filter((b) => !needle || fold(b.title).includes(needle) || fold(b.author).includes(needle))
    .sort((a, b) => order[a.status] - order[b.status]);

  return (
    <Sheet visible={visible} onClose={onClose} title={t().compose.pickTitle} subtitle={t().compose.pickSubtitle}>
      <SearchField value={query} onChangeText={setQuery} placeholder={t().compose.searchShelf} />
      <View style={styles.pickList}>
        {books.length === 0 ? (
          <Text color="textSecondary">{t().compose.noneOnShelf}</Text>
        ) : (
          books.map((b) => (
            <Pressable
              key={b.id}
              accessibilityRole="button"
              onPress={() => onPick(b)}
              style={({ pressed }) => [styles.pickRow, pressed && styles.pressedRow]}
            >
              <BookCover book={b} width={32} />
              <View style={styles.flex}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {b.title}
                </Text>
                <Text variant="caption" color="textSecondary" numberOfLines={1}>
                  {b.author}
                </Text>
              </View>
            </Pressable>
          ))
        )}
      </View>
    </Sheet>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.lg,
  },
  kinds: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  bookPick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  bookPlaceholder: {
    width: 44,
    height: 66,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  pressed: {
    opacity: 0.8,
  },
  stars: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  pickList: {
    gap: 2,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.control,
  },
  pressedRow: {
    backgroundColor: colors.surfacePressed,
  },
}));
