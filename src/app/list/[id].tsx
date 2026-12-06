import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { BackButton, Button, confirm, EmptyState, Icon, PageHeader, Screen, Sheet, showToast, Text, TextField } from '@/components/ui';
import type { Book } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import { BookPicker } from '@/features/club/BookPicker';
import { person, useFeedState } from '@/features/feed/feedStore';
import { setStatus, useLibrary } from '@/features/library/libraryStore';
import { Ledge, listBooks, visibilityIcon, visibilityLabel } from '@/features/lists/ListLedge';
import {
  addToList,
  isMyList,
  listById,
  refreshLists,
  removeFromList,
  setListNote,
  useLists,
} from '@/features/lists/listStore';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

const PER_ROW = 3;

// One reading list: its books on glass ledges, three to a ledge, and the
// notes on why each is there. The owner adds books, writes notes and takes
// books off; anyone else may pick books from it for their own To read.
export default function ListScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useLibrary();
  useFeedState();
  const state = useLists();
  const list = listById(id, state);
  const screen = useWindowDimensions();
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<Book | null>(null);
  // Picking books for To read, on someone else's list.
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);

  useEffect(() => {
    refreshLists();
  }, [id]);

  if (!list) {
    return (
      <Screen>
        <BackButton />
        <EmptyState
          title={state.loaded ? t().lists.notFound : t().lists.loading}
          body={state.loaded ? t().lists.notFoundBody : undefined}
          action={state.loaded ? { label: t().lists.goBack, onPress: () => goBack() } : undefined}
        />
      </Screen>
    );
  }

  const mine = isMyList(list, state);
  const owner = mine ? undefined : person(list.owner);
  const books = listBooks(list);
  const notes = list.items.filter((item) => item.note);
  // Covers fill the width, three to a ledge.
  const cover = Math.floor((screen.width - spacing.screen * 2 - spacing.md * (PER_ROW - 1)) / PER_ROW);
  const rows = Array.from({ length: Math.ceil(books.length / PER_ROW) }, (_, index) =>
    books.slice(index * PER_ROW, index * PER_ROW + PER_ROW),
  );
  // Books not on the reader's shelf yet are the ones that can go to To read.
  const addable = books.filter((book) => book.status === 'none');

  const tapBook = (book: Book) => {
    tapFeedback();
    if (picking) {
      if (book.status !== 'none') return;
      setPicked((now) => (now.includes(book.id) ? now.filter((each) => each !== book.id) : [...now, book.id]));
    } else if (mine) {
      setOpen(book);
    } else {
      router.push({ pathname: '/book/[id]', params: { id: book.id } });
    }
  };

  const pickAll = async () => {
    if (!(await confirm(t().lists.pickAllTitle, t().lists.pickAllMessage(addable.length), t().lists.pickAll))) return;
    setPicked(addable.map((book) => book.id));
  };

  const addPicked = () => {
    for (const bookId of picked) setStatus(bookId, 'tbr');
    successFeedback();
    showToast(t().lists.added(picked.length));
    setPicked([]);
    setPicking(false);
  };

  return (
    <View style={styles.root}>
      <Screen scroll contentStyle={styles.content}>
        <BackButton />
        <PageHeader
          style={styles.header}
          eyebrow={owner ? t().lists.ownerList(owner.name) : t().lists.readingList}
          title={list.title}
          subtitle={list.about || undefined}
        />
        <View style={styles.meta}>
          <Icon name={visibilityIcon[list.visibility]} size={14} color="textMuted" />
          <Text variant="caption" color="textMuted">
            {visibilityLabel[list.visibility]} · {t().common.books(books.length)}
          </Text>
        </View>

        {mine ? (
          <View style={styles.actions}>
            <Button icon="plus" label={t().lists.addBook} onPress={() => setAdding(true)} style={styles.flex} />
            <Button
              variant="secondary"
              label={t().lists.editShort}
              onPress={() => router.push({ pathname: '/list/new', params: { id: list.id } })}
            />
          </View>
        ) : addable.length ? (
          picking ? (
            <View style={styles.actions}>
              <Button variant="secondary" label={t().common.cancel} onPress={() => { setPicking(false); setPicked([]); }} />
              <Button variant="quiet" label={t().lists.pickAll} onPress={pickAll} />
            </View>
          ) : (
            <Button variant="secondary" icon="bookmark" label={t().lists.addToTbr} onPress={() => setPicking(true)} />
          )
        ) : null}
        {picking ? (
          <Text variant="small" color="textSecondary">
            {t().lists.pickHint}
          </Text>
        ) : null}

        {books.length ? (
          rows.map((row, index) => (
            <Ledge key={index} color={list.color}>
              <View style={styles.row}>
                {row.map((book) => {
                  const on = picked.includes(book.id);
                  const shelved = picking && book.status !== 'none';
                  return (
                    <Pressable
                      key={book.id}
                      accessibilityRole="button"
                      accessibilityLabel={book.title}
                      accessibilityState={picking ? { selected: on, disabled: shelved } : undefined}
                      onPress={() => tapBook(book)}
                      style={[styles.cover, shelved && styles.shelved]}
                    >
                      <BookCover book={book} width={cover} />
                      {on ? (
                        <View style={styles.check}>
                          <Icon name="check" size={16} color="textOnAccent" strokeWidth={2.5} />
                        </View>
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </Ledge>
          ))
        ) : (
          <Text color="textSecondary">
            {mine ? t().lists.emptyMine : t().lists.emptyTheirs}
          </Text>
        )}

        {notes.length ? (
          <View style={styles.notes}>
            <Text variant="subheading">{t().lists.whyHere}</Text>
            {notes.map((item) => {
              const book = books.find((each) => each.id === item.bookId);
              if (!book) return null;
              return (
                <View key={item.bookId} style={styles.note}>
                  <Text variant="label">{book.title}</Text>
                  <Text color="textSecondary">{item.note}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </Screen>

      {picking && picked.length ? (
        <View style={styles.bar}>
          <Button label={t().lists.addToTbrCount(picked.length)} onPress={addPicked} />
        </View>
      ) : null}

      {mine ? <AddSheet visible={adding} listId={list.id} onClose={() => setAdding(false)} /> : null}
      {mine && open ? (
        <BookSheet
          listId={list.id}
          book={open}
          note={list.items.find((item) => item.bookId === open.id)?.note ?? ''}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </View>
  );
}

// Picks a book from the shelf or a search, with an optional note.
function AddSheet({ visible, listId, onClose }: { visible: boolean; listId: string; onClose: () => void }) {
  const [book, setBook] = useState<Book | null>(null);
  const [note, setNote] = useState('');
  const close = () => {
    setBook(null);
    setNote('');
    onClose();
  };
  const add = async () => {
    if (!book) return;
    const chosen = book;
    close();
    try {
      await addToList(listId, chosen, note);
      successFeedback();
    } catch {
      showToast(t().lists.addFailed);
    }
  };
  return (
    <Sheet visible={visible} onClose={close} title={t().lists.addBook} subtitle={t().lists.pickOrSearch}>
      <View style={styles.sheet}>
        <BookPicker picked={book} onPick={setBook} />
        {book ? (
          <>
            <TextField
              label={t().lists.whyOptional}
              value={note}
              onChangeText={setNote}
              placeholder={t().lists.oneSentence}
              maxLength={280}
              multiline
            />
            <Button label={t().lists.addToList} onPress={add} />
          </>
        ) : null}
      </View>
    </Sheet>
  );
}

// A book on the reader's own list: open it, change its note, or take it off.
function BookSheet({ listId, book, note, onClose }: { listId: string; book: Book; note: string; onClose: () => void }) {
  const [text, setText] = useState(note);
  const save = async () => {
    onClose();
    try {
      await setListNote(listId, book.id, text);
    } catch {
      showToast(t().lists.noteFailed);
    }
  };
  const remove = async () => {
    onClose();
    try {
      await removeFromList(listId, book.id);
      showToast(t().lists.removed);
    } catch {
      showToast(t().lists.removeFailed);
    }
  };
  return (
    <Sheet visible onClose={onClose} title={book.title} subtitle={book.author}>
      <View style={styles.sheet}>
        <TextField
          label={t().lists.why}
          value={text}
          onChangeText={setText}
          placeholder={t().lists.oneSentence}
          maxLength={280}
          multiline
        />
        <Button label={t().lists.saveNote} onPress={save} disabled={text.trim() === note} />
        <Button
          variant="secondary"
          label={t().lists.openBook}
          onPress={() => {
            onClose();
            router.push({ pathname: '/book/[id]', params: { id: book.id } });
          }}
        />
        <Button variant="quiet" label={t().lists.remove} onPress={remove} />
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
    gap: spacing.xl,
    paddingBottom: 120,
  },
  header: {
    marginTop: -spacing.md,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: -spacing.lg,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  flex: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: 8,
  },
  cover: {
    shadowColor: colors.shadow,
    shadowOpacity: 0.28,
    shadowRadius: 6,
    shadowOffset: { width: 2, height: 4 },
  },
  shelved: {
    opacity: 0.4,
  },
  check: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 26,
    height: 26,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notes: {
    gap: spacing.md,
  },
  note: {
    gap: 2,
  },
  bar: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    bottom: spacing.xl,
  },
  sheet: {
    gap: spacing.md,
  },
}));
