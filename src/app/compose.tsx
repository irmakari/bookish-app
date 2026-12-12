import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import {
  BackButton,
  Button,
  Icon,
  type IconName,
  ListGroup,
  ListRow,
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
import { spineColours } from '@/features/book/spineColours';
import { FeedCard } from '@/features/feed/FeedCard';
import { editPost, me, postById, publish } from '@/features/feed/feedStore';
import { myBooks, setPage, setRating, useLibrary } from '@/features/library/libraryStore';
import { hasBlockedWord } from '@/lib/contentFilter';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { fold } from '@/lib/turkish';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

type Kind = 'quote' | 'review' | 'update' | 'thought';

const kinds: Kind[] = ['quote', 'review', 'update', 'thought'];
const kindIcons: Record<Kind, IconName> = { quote: 'quote', review: 'star', update: 'bookmark', thought: 'comment' };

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
  // A quote card's colour, when not the book's own.
  const [color, setColor] = useState<string | undefined>(editing?.color);
  // A review that gives the book away.
  const [spoiler, setSpoiler] = useState(editing?.spoiler ?? false);
  const book = bookId ? bookById(bookId) : undefined;
  // A thought may be about no book at all.
  const needsBook = kind !== 'thought';

  const pageNumber = page ? Number(page) : book?.page ?? 0;
  const pageProblem = book && page && Number(page) > book.pages ? t().compose.tooManyPages(book.pages) : null;

  const unchanged =
    !!editing &&
    text.trim() === startText.trim() &&
    page === startPage &&
    rating === editing.rating &&
    color === editing.color &&
    spoiler === editing.spoiler;

  const problem =
    !book && needsBook
      ? t().compose.pickBook
      : kind === 'quote' && !text.trim()
        ? t().compose.writeQuote
        : kind === 'review' && !rating
          ? t().compose.rate
          : (kind === 'update' || kind === 'thought') && !text.trim()
            ? t().compose.writeThought
            : pageProblem ??
              (unchanged ? t().compose.unchanged : null);

  // What the post will look like in friends' feeds.
  const preview: FeedItem | null = useMemo(() => {
    const base = editing
      ? { id: 'preview', friend: me(), when: editing.when, likes: 0, comments: 0, edited: editing.edited || !unchanged }
      : { id: 'preview', friend: me(), when: t().time.now, likes: 0, comments: 0 };
    if (kind === 'thought') return { ...base, kind: 'thought', book, text: text || '…' };
    if (!book) return null;
    if (kind === 'quote') return { ...base, kind: 'quote', book, page: pageNumber, quote: text || '…', color };
    if (kind === 'review') return { ...base, kind: 'finished', book, rating: rating ?? 0, review: text, spoiler };
    return { ...base, kind: 'update', book, page: pageNumber, text: text || '…' };
  }, [book, kind, pageNumber, text, rating, color, spoiler, editing, unchanged]);

  // Whatever was written is lost on leaving, so leaving asks first.
  const allowLeave = useConfirmLeave(
    text.trim() !== startText.trim() ||
      (!!editing &&
        (page !== startPage || rating !== editing.rating || color !== editing.color || spoiler !== editing.spoiler)),
    {
      title: editing ? t().compose.editLeaveTitle : t().compose.leaveTitle,
      message: editing ? t().compose.editLeaveBody : t().compose.leaveBody,
      confirmLabel: t().manual.leave,
    },
  );

  // Shared once: a second tap before the page has gone must not post twice.
  const sent = useRef(false);
  // Waiting for the server to take a new post.
  const [sending, setSending] = useState(false);
  const share = () => {
    if (problem || sent.current) return;
    if (hasBlockedWord(text)) return showToast(t().common.notAllowed);
    sent.current = true;
    if (editing) {
      editPost(editing.id, {
        text: text.trim(),
        page: kind === 'quote' || kind === 'update' ? pageNumber : undefined,
        rating,
        color: kind === 'quote' ? color : undefined,
        spoiler: kind === 'review' ? spoiler : undefined,
      });
      if (kind === 'review' && book && library.entries[book.id] && rating !== book.rating) setRating(book.id, rating);
      return done();
    }
    let saved: Promise<boolean> | undefined;
    if (kind === 'thought') saved = publish({ kind, book, text: text.trim() });
    else if (book && kind === 'quote') saved = publish({ kind, book, page: pageNumber, quote: text.trim(), color });
    else if (book && kind === 'review') {
      saved = publish({ kind, book, rating: rating ?? 0, review: text.trim(), spoiler });
      setRating(book.id, rating);
    } else if (book && kind === 'update') {
      saved = publish({ kind, book, page: pageNumber, text: text.trim() });
      if (library.entries[book.id] && pageNumber !== book.page) setPage(book.id, pageNumber);
    }
    if (!saved) return done();
    // The page stays until the server has the post. Refused (a suspended
    // account, no connection), the words stay here to send again; the toast
    // has said why.
    setSending(true);
    void saved.then((ok) => {
      if (ok) return done();
      sent.current = false;
      setSending(false);
    });
  };

  // After sharing or saving: back to the feed.
  function done() {
    allowLeave();
    successFeedback();
    if (editing) {
      showToast(t().compose.saved);
      goBack('/feed');
      return;
    }
    showToast(t().compose.shared);
    if (router.canGoBack()) router.back();
    router.navigate('/feed');
  }

  return (
    <View style={styles.root}>
      <Screen scroll contentStyle={styles.content}>
        <TopBar left={<BackButton onPress={() => goBack('/feed')} />} title={editing ? t().compose.editTitle : t().feed.newPost} />

        {editing ? null : (
          // Four equal tiles in one row, each with its mark: chips wrapped
          // onto a second line.
          <View accessibilityRole="radiogroup" style={styles.kinds}>
            {kinds.map((option) => {
              const selected = kind === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t().compose.kinds[option]}
                  onPress={() => {
                    if (!selected) tapFeedback();
                    setKind(option);
                  }}
                  style={({ pressed }) => [styles.kind, selected && styles.kindOn, pressed && !selected && styles.kindPressed]}
                >
                  <Icon name={kindIcons[option]} size={20} color={selected ? 'textOnAccent' : 'textSecondary'} strokeWidth={1.75} />
                  <Text
                    variant="caption"
                    color={selected ? 'textOnAccent' : 'text'}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                    maxFontSizeMultiplier={1.2}
                  >
                    {t().compose.kinds[option]}
                  </Text>
                </Pressable>
              );
            })}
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
              {editing ? null : kind === 'thought' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t().compose.removeBook}
                  onPress={() => setBookId(undefined)}
                  hitSlop={10}
                >
                  <Icon name="close" size={18} color="textSecondary" />
                </Pressable>
              ) : (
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
              <View style={styles.flex}>
                <Text variant="bodyStrong">{needsBook ? t().compose.whichBook : t().compose.bookOptional}</Text>
                {needsBook ? null : (
                  <Text variant="small" color="textSecondary">
                    {t().compose.optional}
                  </Text>
                )}
              </View>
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
          label={
            kind === 'quote'
              ? t().compose.quote
              : kind === 'review'
                ? t().compose.review
                : kind === 'thought'
                  ? t().compose.thought
                  : t().compose.update
          }
          value={text}
          onChangeText={setText}
          placeholder={
            kind === 'quote'
              ? t().compose.quotePlaceholder
              : kind === 'review'
                ? t().compose.reviewPlaceholder
                : kind === 'thought'
                  ? t().compose.thoughtPlaceholder
                  : t().compose.updatePlaceholder
          }
          multiline
          maxLength={kind === 'quote' ? 600 : 1500}
        />
        {kind === 'review' ? (
          <ListGroup>
            <ListRow
              title={t().compose.spoiler}
              subtitle={t().compose.spoilerHint}
              trailing={
                <Switch
                  accessibilityLabel={t().compose.spoiler}
                  value={spoiler}
                  onValueChange={setSpoiler}
                  trackColor={{ true: colors.accent, false: colors.border }}
                  thumbColor={colors.surface}
                  ios_backgroundColor={colors.border}
                />
              }
            />
          </ListGroup>
        ) : null}
        {kind === 'quote' || kind === 'update' ? (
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
        <Button
          label={editing ? t().compose.save : t().compose.share}
          disabled={!!problem}
          loading={sending}
          onPress={share}
        />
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
            {kind === 'quote' && book ? (
              <CardColours book={book} value={color} onChange={setColor} />
            ) : null}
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
  const common = { id, book: item.book, when: item.when, edited: !!item.edited, color: undefined, spoiler: false };
  switch (item.kind) {
    case 'quote':
      return { ...common, kind: 'quote' as const, text: item.quote, page: item.page, rating: undefined, color: item.color };
    case 'update':
      return { ...common, kind: 'update' as const, text: item.text, page: item.page, rating: undefined };
    case 'thought':
      return { ...common, kind: 'thought' as const, text: item.text, page: 0, rating: undefined };
    case 'finished':
      return {
        ...common,
        kind: 'review' as const,
        text: item.review,
        page: 0,
        rating: item.rating || undefined,
        spoiler: !!item.spoiler,
      };
  }
}

// The colours a quote's card can take: the book's own first, then the
// spine colours.
function CardColours({ book, value, onChange }: { book: Book; value?: string; onChange: (colour?: string) => void }) {
  const own = book.spine.toUpperCase();
  const options = [own, ...spineColours.filter((colour) => colour.toUpperCase() !== own)];
  const current = (value ?? own).toUpperCase();
  return (
    <View style={styles.colours}>
      <Text variant="label" color="textSecondary">
        {t().compose.cardColour}
        {value ? '' : ` · ${t().compose.bookColour}`}
      </Text>
      <View style={styles.swatches}>
        {options.map((colour, index) => {
          const selected = colour.toUpperCase() === current;
          return (
            <Pressable
              key={colour}
              accessibilityRole="button"
              accessibilityLabel={index === 0 ? t().compose.bookColour : colour}
              accessibilityState={{ selected }}
              onPress={() => {
                tapFeedback();
                onChange(index === 0 ? undefined : colour);
              }}
              hitSlop={4}
              style={[styles.swatchRing, selected && styles.swatchRingOn]}
            >
              <View style={[styles.swatch, { backgroundColor: colour }]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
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
    gap: spacing.sm,
  },
  kind: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    paddingVertical: spacing.md,
    paddingHorizontal: 2,
    borderRadius: radii.control,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  kindOn: {
    borderColor: colors.accent,
    backgroundColor: colors.accent,
  },
  kindPressed: {
    backgroundColor: colors.surfacePressed,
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
  colours: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  swatchRing: {
    padding: 3,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchRingOn: {
    borderColor: colors.text,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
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
