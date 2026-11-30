import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  BackButton,
  Button,
  Chip,
  Icon,
  Screen,
  Sheet,
  showToast,
  StarRating,
  Text,
  TextField,
} from '@/components/ui';
import { type Book, bookById } from '@/data/books';
import type { FeedItem } from '@/data/feed';
import { BookCover } from '@/features/book/BookCover';
import { FeedCard } from '@/features/feed/FeedCard';
import { me, publish } from '@/features/feed/feedStore';
import { myBooks, setPage, setRating, useLibrary } from '@/features/library/libraryStore';
import { successFeedback } from '@/lib/haptics';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';

type Kind = 'quote' | 'review' | 'update';

const kinds: { value: Kind; label: string }[] = [
  { value: 'quote', label: 'Alıntı' },
  { value: 'review', label: 'İnceleme' },
  { value: 'update', label: 'Okuma notu' },
];

export default function ComposeScreen() {
  const params = useLocalSearchParams<{ kind?: Kind; bookId?: string; quoteId?: string }>();
  const library = useLibrary();
  const startBook = params.bookId ? bookById(params.bookId) : undefined;
  const startQuote = params.quoteId
    ? library.entries[params.bookId ?? '']?.quotes.find((q) => q.id === params.quoteId)
    : undefined;

  const [kind, setKind] = useState<Kind>(params.kind ?? 'quote');
  const [bookId, setBookId] = useState<string | undefined>(startBook?.id);
  const [picking, setPicking] = useState(false);
  const [text, setText] = useState(startQuote?.text ?? '');
  const [page, setPageText] = useState(startQuote ? String(startQuote.page) : '');
  const [rating, setRatingValue] = useState<number | undefined>(startBook?.rating);
  const book = bookId ? bookById(bookId) : undefined;

  const pageNumber = page ? Number(page) : book?.page ?? 0;
  const pageProblem = book && page && Number(page) > book.pages ? `Kitap ${book.pages} sayfa` : null;

  const problem = !book
    ? 'Bir kitap seç'
    : kind === 'quote' && !text.trim()
      ? 'Alıntıyı yaz'
      : kind === 'review' && !rating
        ? 'Puan ver'
        : kind === 'update' && !text.trim()
          ? 'Ne düşündüğünü yaz'
          : pageProblem;

  // What the post will look like in friends' feeds.
  const preview: FeedItem | null = useMemo(() => {
    if (!book) return null;
    const base = { id: 'preview', friend: me(), when: 'şimdi', likes: 0, comments: 0 };
    if (kind === 'quote') return { ...base, kind: 'quote', book, page: pageNumber, quote: text || '…' };
    if (kind === 'review') return { ...base, kind: 'finished', book, rating: rating ?? 0, review: text };
    return { ...base, kind: 'update', book, page: pageNumber, text: text || '…' };
  }, [book, kind, pageNumber, text, rating]);

  // Whatever was written is lost on leaving, so leaving asks first.
  const allowLeave = useConfirmLeave(text.trim() !== (startQuote?.text ?? '').trim(), {
    title: 'Gönderi paylaşılmadı',
    message: 'Çıkarsan yazdıkların kaybolur.',
    confirmLabel: 'Çık',
  });

  const share = () => {
    if (!book || problem) return;
    allowLeave();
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
    showToast('Paylaşıldı');
    if (router.canGoBack()) router.back();
    router.navigate('/feed');
  };

  return (
    <View style={styles.root}>
      <Screen scroll contentStyle={styles.content}>
        <View style={styles.header}>
          <BackButton onPress={() => goBack('/feed')} />
          <Text variant="subheading">Gönderi paylaş</Text>
          <View style={{ width: 40 }} />
        </View>

        <View style={styles.kinds}>
          {kinds.map((option) => (
            <Chip key={option.value} label={option.label} selected={kind === option.value} onPress={() => setKind(option.value)} />
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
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
              <Text variant="label" color="textSecondary">
                Değiştir
              </Text>
            </>
          ) : (
            <>
              <View style={styles.bookPlaceholder}>
                <Icon name="book" size={20} color="textMuted" />
              </View>
              <Text variant="bodyStrong" style={styles.flex}>
                Hangi kitap?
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
          label={kind === 'quote' ? 'Alıntı' : kind === 'review' ? 'İnceleme (isteğe bağlı)' : 'Ne düşünüyorsun?'}
          value={text}
          onChangeText={setText}
          placeholder={
            kind === 'quote'
              ? 'Altını çizdiğin satır'
              : kind === 'review'
                ? 'Kitap sende ne bıraktı?'
                : 'Bu bölüm beni çok şaşırttı…'
          }
          multiline
          maxLength={kind === 'quote' ? 600 : 1500}
        />
        {kind !== 'review' ? (
          <TextField
            label="Sayfa"
            value={page}
            onChangeText={(value) => setPageText(value.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            placeholder={book?.page ? String(book.page) : 'Örn. 120'}
            hint={pageProblem ?? (kind === 'update' ? 'Spoiler olmasın diye arkadaşların bu sayfaya gelince görür' : undefined)}
            error={!!pageProblem}
            maxLength={5}
          />
        ) : null}

        {preview ? (
          <View style={styles.preview}>
            <Text variant="eyebrow" color="textSecondary">
              Önizleme
            </Text>
            <View pointerEvents="none">
              <FeedCard item={preview} detail />
            </View>
          </View>
        ) : null}

        <Button label="Paylaş" disabled={!!problem} onPress={share} />
        {problem ? (
          <Text variant="caption" color="textMuted" align="center">
            {problem}
          </Text>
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

// The reader's own books to pick from, searchable.
function BookPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (book: Book) => void }) {
  useLibrary();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase('tr-TR');
  const order = { reading: 0, read: 1, tbr: 2, dnf: 3, none: 4 };
  const books = myBooks()
    .filter((b) => !needle || b.title.toLocaleLowerCase('tr-TR').includes(needle) || b.author.toLocaleLowerCase('tr-TR').includes(needle))
    .sort((a, b) => order[a.status] - order[b.status]);

  return (
    <Sheet visible={visible} onClose={onClose} title="Kitap seç" subtitle="Rafındaki kitaplardan">
      <TextField value={query} onChangeText={setQuery} placeholder="Rafında ara" autoCorrect={false} />
      <View style={styles.pickList}>
        {books.length === 0 ? (
          <Text color="textSecondary">Rafında bu isimde bir kitap yok.</Text>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  preview: {
    gap: spacing.sm,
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
