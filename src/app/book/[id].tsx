import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  BackButton,
  Button,
  Card,
  confirm,
  EmptyState,
  Icon,
  IconButton,
  ListGroup,
  ListRow,
  Screen,
  Section,
  Sheet,
  showToast,
  StarRating,
  Text,
} from '@/components/ui';
import { bookById, progress, statusLabel } from '@/data/books';
import { moodsForBook } from '@/data/readingLog';
import { BookFlip } from '@/features/book/BookFlip';
import { BookAbout, BookPreview } from '@/features/book/BookPreview';
import { pickCoverPhoto } from '@/features/book/coverCrop';
import { closeBook } from '@/features/book/openBook';
import {
  friendNotesFor,
  isFriend,
  isMe,
  lockedNotesFor,
  person,
  postitsLeftFor,
  postitsOnBook,
  useFeedState,
  useLockedNotes,
} from '@/features/feed/feedStore';
import { OpenBookSpread, spreadGeometry } from '@/features/book/OpenBookSpread';
import { DateSheet, dayLabel } from '@/features/library/DayPicker';
import { FinishSheet, PageSheet } from '@/features/library/editors';
import { usePercentMode } from '@/features/library/percentMode';
import { PostItDeck } from '@/features/feed/PostItNote';
import { type Entry, removeFromLibrary, setDates, setOwnCover, setRating, setRibbon, touch, useEntry } from '@/features/library/libraryStore';
import { Ribbon, ribbonColour, ribbonColours } from '@/features/shelf/Ribbon';
import { StatusSheet } from '@/features/library/StatusSheet';
import { wipeDust } from '@/features/shelf/dustStore';
import { genitive } from '@/lib/turkish';
import { colors, radii, sizes, spacing, themed } from '@/theme';

// A book just put on the shelf from its preview: the shut copy rises into
// place, waits a moment, then its cover swings open on the reader's pages.
// (Not a layout animation: on the web those leave the view positioned
// absolutely once done, out of the page's flow.)
const ARRIVE = { duration: 420, easing: Easing.out(Easing.cubic) };
// How long the shut book is shown before it opens.
const OPEN_AFTER = 700;
// The screen behind post-its lifted off the page: dimmed, but solid, so the
// corner of a note that curls up shows the same colour under it.
const DIMMED = '#3B3530';
// What follows the open book comes in once it has.
const SETTLE = FadeInDown.delay(OPEN_AFTER + 450).duration(380);

export default function BookScreen() {
  // `closed`: show the book shut, cover up, until the reader opens it (as
  // when it is opened from a club rather than from the shelf).
  const { id, from, friend: friendId, closed } = useLocalSearchParams<{
    id: string;
    from?: string;
    friend?: string;
    closed?: string;
  }>();
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const geometry = spreadGeometry(screen.width, insets.top);
  const entry = useEntry(id);
  const social = useFeedState();
  // Followed by percentage (a Kindle book): progress reads as a percentage.
  const book = bookById(id);
  const percent = usePercentMode(id, book?.pages ?? 0);

  const [statusOpen, setStatusOpen] = useState(false);
  const [pageOpen, setPageOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [editingDate, setEditingDate] = useState<'start' | 'finish' | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // The post-its inside the cover, lifted off the page to be read in full.
  // Which of them to show first; null while they stay on the page.
  const [readingNotes, setReadingNotes] = useState<number | null>(null);
  // What was picked in the menu, done once it has gone: iOS shows one sheet
  // (or picker, or page) at a time, and one opened over a closing sheet is lost.
  const [afterMenu, setAfterMenu] = useState<(() => void) | null>(null);
  const fromMenu = (action: () => void) => {
    setAfterMenu(() => action);
    setMenuOpen(false);
  };
  // The open copy being shut where it lies to show its cover ('shut'), or
  // opened again ('open'); null while it simply lies open.
  const [flip, setFlip] = useState<'shut' | 'open' | null>(closed === '1' ? 'shut' : null);
  // Only the first shut is already in place; any later one is animated.
  const [startShut, setStartShut] = useState(closed === '1');
  // How wide the shut cover lies, so a shut book goes back to the shelf from there.
  const [shutWidth, setShutWidth] = useState(geometry.pageWidth);
  // Put on the shelf from the preview just now; see ARRIVE.
  const [arriving, setArriving] = useState(false);
  // 0 just appeared, 1 in place.
  const arrival = useSharedValue(1);
  const arrive = useAnimatedStyle(() => ({
    opacity: arrival.value,
    transform: [{ translateY: (1 - arrival.value) * 24 }, { scale: 0.92 + 0.08 * arrival.value }],
  }));
  const flipDone = useCallback(() => {
    setFlip(null);
    setStartShut(false);
  }, []);
  useEffect(() => {
    if (!arriving) return;
    const timer = setTimeout(() => setFlip('open'), OPEN_AFTER);
    return () => clearTimeout(timer);
  }, [arriving]);
  // Opened from someone else's shelf: the reader can stick a note on it.
  const owner = friendId && !isMe(friendId) ? person(friendId) : undefined;

  // Opening a book wipes the dust off its spine.
  useEffect(() => {
    if (!id) return;
    wipeDust(id);
    touch(id);
  }, [id]);

  // Friends' notes further on than the reader, as markers without words.
  useLockedNotes(id ?? '', book?.status === 'read' ? Infinity : (book?.page ?? 0));

  if (!book) {
    return (
      <Screen>
        <BackButton />
        <EmptyState
          title="Bu kitap bulunamadı"
          body="Raftan kaldırılmış ya da bağlantı eski olabilir."
          action={{ label: 'Rafıma dön', onPress: () => router.replace('/') }}
        />
      </Screen>
    );
  }

  const owned = !!entry;
  // Not on the reader's shelf, nor opened from a friend's: a book being
  // looked over, shown by its cover instead of as an open copy.
  const preview = !owned && !owner;
  const read = progress(book);
  // Notes up to the reader's page come with their words; later ones only
  // say who and where.
  // How the reader's sittings with this book felt, when they said.
  const moods = moodsForBook(book.id);
  const friendNotes = [
    ...friendNotesFor(book.id, social).map((note) => ({ ...note, key: note.id, open: true })),
    ...lockedNotesFor(book.id, social).map((note, index) => ({
      ...note,
      key: `${note.userId}-${note.page}-${index}`,
      text: '',
      open: false,
    })),
  ].sort((a, b) => a.page - b.page);
  const postits = postitsOnBook(book.id, social);
  const myNote = owner ? postitsLeftFor(owner.id, social).find((note) => note.bookId === book.id) : undefined;
  const currentPage = book.page ?? 0;
  // Back to the shelf the book came from: it closes and slides into its slot.
  const goBack = () => {
    // A shut book goes straight back, without opening first.
    if (from === 'shelf' && closeBook(book, flip === 'shut' ? shutWidth : undefined)) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  // From the shelf the system's edge swipe is off (it would skip the book
  // closing), so the same swipe from the left edge is caught here instead.
  const edgeSwipe = Gesture.Pan()
    .enabled(from === 'shelf')
    .hitSlop({ left: 0, width: 28 })
    .activeOffsetX(12)
    .failOffsetY([-24, 24])
    .onEnd((event) => {
      if (event.translationX > 60 || event.velocityX > 600) scheduleOnRN(goBack);
    });
  const openJournal = () => router.push({ pathname: '/journal/[id]', params: { id: book.id } });
  // A note for a friend's copy is written on a page of its own.
  const writePostIt = () => owner && router.push({ pathname: '/postit', params: { to: owner.id, bookId: book.id } });
  const startSession = () => router.push({ pathname: '/session/[id]', params: { id: book.id } });
  // Post-its peeking out of the pages: the one the reader left on a
  // friend's copy, or those friends left on the reader's, newest on top.
  const stuck = owner
    ? myNote
      ? [{ ...myNote, sign: '— sen' }]
      : []
    : postits
        .slice()
        .reverse()
        .map((item) => ({ ...item, sign: `— ${item.friend.name}` }));
  // A tap on one: on a friend's copy, change the note; on the reader's,
  // lift them off the page, starting with the one tapped.
  const tapNote = (index: number) => (owner && isFriend(owner.id, social) ? writePostIt() : setReadingNotes(index));
  // The reader's own photo of their copy's cover; the book shuts to show it.
  const changeCover = async (camera: boolean) => {
    const photo = await pickCoverPhoto(camera);
    if (!photo) return;
    setOwnCover(book.id, photo);
    if (!preview) setFlip('shut');
    showToast('Kapak senin fotoğrafın oldu');
  };

  return (
    <GestureDetector gesture={edgeSwipe}>
      <View style={styles.root}>
        <Screen scroll contentStyle={styles.content}>
          {/* The back row and the open book, spaced exactly as the opening animation expects. */}
          <View>
            <View style={styles.topBar}>
              <BackButton onPress={goBack} />
              {owned ? <IconButton plain icon="more" label="Diğer" onPress={() => setMenuOpen(true)} /> : null}
            </View>
            {preview ? null : (
              <Animated.View style={[styles.spreadWrap, arrive]}>
                {flip ? (
                  <BookFlip
                    book={book}
                    pageWidth={geometry.pageWidth}
                    pageHeight={geometry.pageHeight}
                    shut={flip === 'shut'}
                    startShut={startShut}
                    ownerName={owner?.name}
                    ownerId={owner?.id}
                    ownerHandle={owner?.handle}
                    onOpen={() => setFlip('open')}
                    onOpened={flipDone}
                    onCoverWidth={setShutWidth}
                    notes={stuck}
                  />
                ) : (
                  <OpenBookSpread
                    book={book}
                    pageWidth={geometry.pageWidth}
                    onOpenJournal={owned ? openJournal : undefined}
                    onClose={goBack}
                    onShut={() => setFlip('shut')}
                    notes={stuck}
                    onNotePress={tapNote}
                    ownerName={owner?.name}
                    ownerId={owner?.id}
                    ownerHandle={owner?.handle}
                  />
                )}
              </Animated.View>
            )}
          </View>

          {preview ? (
            <BookPreview
              book={book}
              onAdded={(status) => {
                showToast(status === 'read' ? 'Okudum rafına geçti. Puan vermeyi unutma' : 'Rafına eklendi');
                // The copy arrives shut and opens itself.
                setStartShut(true);
                setFlip('shut');
                setArriving(true);
                arrival.set(0);
                arrival.set(withTiming(1, ARRIVE));
              }}
            />
          ) : null}

          {/* Post-its go only between friends, who follow each other. */}
          {owner && isFriend(owner.id, social) ? (
            myNote ? (
              <Button variant="secondary" size="sm" icon="edit" label="Notu değiştir" onPress={writePostIt} style={styles.center} />
            ) : (
              <ListGroup>
                <ListRow
                  leading={<View style={styles.postitMark} />}
                  title="Post-it bırak"
                  subtitle={`${genitive(owner.name)} rafındaki bu kitaba bir not yapıştır`}
                  onPress={writePostIt}
                />
              </ListGroup>
            )
          ) : null}

          {owned ? (
            <Animated.View entering={arriving ? SETTLE : undefined} style={styles.statusBlock}>
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Durumu değiştir"
                onPress={() => setStatusOpen(true)}
                style={({ pressed }) => [styles.statusPill, pressed && styles.pressed]}
              >
                <Text variant="label" color="accent">
                  {statusLabel[book.status]}
                </Text>
                <Icon name="chevronRight" size={14} color="accent" strokeWidth={2} />
              </Pressable>
              {book.status === 'read' || book.status === 'dnf' ? (
                <View style={styles.rating}>
                  <StarRating value={book.rating} onChange={(value) => setRating(book.id, value)} />
                  <Text variant="caption" color="textMuted">
                    {book.rating ? 'Puanını değiştirmek için dokun' : 'Puan vermek için dokun'}
                  </Text>
                </View>
              ) : null}
            </Animated.View>
          ) : preview ? null : (
            <Button variant="secondary" label="Rafıma ekle" onPress={() => setStatusOpen(true)} />
          )}

          {owned && (book.status === 'reading' || book.status === 'dnf') ? (
            <Animated.View entering={arriving ? SETTLE : undefined}>
              <Card style={styles.progressCard}>
                <View style={styles.progressHead}>
                  <Text variant="eyebrow" color="textSecondary">
                    {book.status === 'dnf' ? 'Bıraktığın yer' : 'İlerleme'}
                  </Text>
                  <Text variant="label" color="textSecondary">
                    %{Math.round(read * 100)}
                  </Text>
                </View>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${Math.round(read * 100)}%` }]} />
                </View>
                <Text variant="small" color="textSecondary">
                  {percent
                    ? `Yaklaşık ${currentPage}. sayfa · basılı ${book.pages} sayfa`
                    : `Sayfa ${currentPage} / ${book.pages} · ${book.pages - currentPage} sayfa kaldı`}
                </Text>
                {book.status === 'reading' ? (
                  <View style={styles.ribbonRow}>
                    <Text variant="small" color="textSecondary">
                      Ayraç
                    </Text>
                    <View style={styles.ribbons}>
                      {ribbonColours.map((colour) => {
                        const on = ribbonColour(book) === colour;
                        return (
                          <Pressable
                            key={colour}
                            accessibilityRole="button"
                            accessibilityLabel="Ayraç rengi"
                            accessibilityState={{ selected: on }}
                            hitSlop={4}
                            onPress={() => setRibbon(book.id, colour)}
                            style={[styles.ribbonSwatch, on && styles.ribbonOn]}
                          >
                            <Ribbon colour={colour} width={10} hang={18} />
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}
                <View style={styles.progressActions}>
                  <Button
                    label={book.status === 'dnf' || currentPage > 0 ? 'Okumaya devam et' : 'Okumaya başla'}
                    onPress={startSession}
                    style={styles.flex}
                  />
                  <Button variant="secondary" label={percent ? 'Yüzde gir' : 'Sayfa gir'} onPress={() => setPageOpen(true)} style={styles.pageButton} />
                </View>
              </Card>
            </Animated.View>
          ) : null}

          {owned && book.status === 'tbr' ? (
            <Animated.View entering={arriving ? SETTLE : undefined}>
              <Button variant="secondary" label="Okumaya başla" onPress={startSession} />
            </Animated.View>
          ) : null}

          {/* The preview already says these under the title. */}
          {preview ? null : (
            <View style={styles.facts}>
              <Fact label="Sayfa" value={String(book.pages)} />
              <Fact label="Yıl" value={book.year ? String(book.year) : '—'} divided />
              <Fact label="Yayınevi" value={book.publisher || '—'} divided />
            </View>
          )}

          <BookAbout book={book} />

          {entry ? (
            <View style={styles.dates}>
              <Text variant="small" color="textSecondary">
                Rafına eklendi: {dayLabel(entry.addedAt)}
              </Text>
              {entry.status !== 'tbr' ? (
                <DateLine label="Başladın" value={entry.startedAt} empty="Başladığın günü ekle" onPress={() => setEditingDate('start')} />
              ) : null}
              {entry.status === 'read' ? (
                <DateLine label="Bitirdin" value={entry.finishedAt} empty="Bitirdiğin günü ekle" onPress={() => setEditingDate('finish')} />
              ) : null}
            </View>
          ) : null}

          {owned ? (
            <ListRow bare leading="book" title="Defterim" subtitle={journalSummary(entry)} onPress={openJournal} />
          ) : null}

          {moods.length ? (
            <Text variant="small" color="textSecondary">
              Bu kitabı okurken: {moods.map((each) => `${each.label} ×${each.count}`).join(' · ')}
            </Text>
          ) : null}

          {friendNotes.length ? (
            <Section title="Arkadaşlarının notları">
              {friendNotes.map((item) => {
                const open = item.open;
                return (
                  <Card key={item.key} style={[styles.note, !open && styles.sealed]}>
                    <View style={styles.friendHead}>
                      <Text variant="label">{item.friend.name}</Text>
                      <Text variant="caption" color="textMuted">
                        s. {item.page}
                        {open ? '' : ' · kilitli'}
                      </Text>
                    </View>
                    {open ? (
                      <Text>{item.text}</Text>
                    ) : (
                      <Text variant="small" color="textMuted">
                        {item.page - currentPage} sayfa sonra açılacak. {genitive(item.friend.name)} notu seni bekliyor.
                      </Text>
                    )}
                  </Card>
                );
              })}
            </Section>
          ) : null}
        </Screen>

        <StatusSheet
          book={statusOpen ? book : null}
          onClose={() => setStatusOpen(false)}
          onPicked={(status) => {
            if (!owned) showToast('Rafına eklendi');
            else if (status === 'read') showToast('Okudum rafına geçti. Puan vermeyi unutma');
            else showToast(`Durum: ${statusLabel[status]}`);
          }}
        />
        <PageSheet book={book} visible={pageOpen} onClose={() => setPageOpen(false)} onFinished={() => setFinishOpen(true)} />
        <FinishSheet book={book} visible={finishOpen} onClose={() => setFinishOpen(false)} />
        <DateSheet
          visible={editingDate === 'start'}
          onClose={() => setEditingDate(null)}
          title="Ne zaman başladın?"
          value={entry?.startedAt ?? null}
          max={entry?.finishedAt}
          onSave={(date) => {
            setDates(book.id, { startedAt: date });
            setEditingDate(null);
          }}
          onClear={() => {
            setDates(book.id, { startedAt: null });
            setEditingDate(null);
          }}
        />
        <DateSheet
          visible={editingDate === 'finish'}
          onClose={() => setEditingDate(null)}
          title="Ne zaman bitirdin?"
          value={entry?.finishedAt ?? null}
          min={entry?.startedAt}
          onSave={(date) => {
            setDates(book.id, { finishedAt: date });
            setEditingDate(null);
          }}
          clearLabel="Hatırlamıyorum, tarihi kaldır"
          onClear={() => {
            setDates(book.id, { finishedAt: null });
            setEditingDate(null);
          }}
        />
        <Sheet
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
          onHidden={() => {
            const action = afterMenu;
            setAfterMenu(null);
            action?.();
          }}
          title={book.title}
        >
          <ListGroup>
            <ListRow
              leading="feed"
              title="İnceleme paylaş"
              chevron={false}
              onPress={() => fromMenu(() => router.push({ pathname: '/compose', params: { kind: 'review', bookId: book.id } }))}
            />
            <ListRow leading="edit" title="Durumu değiştir" chevron={false} onPress={() => fromMenu(() => setStatusOpen(true))} />
            <ListRow leading="camera" title="Kapağın fotoğrafını çek" chevron={false} onPress={() => fromMenu(() => changeCover(true))} />
            <ListRow leading="photo" title="Kapağı galeriden seç" chevron={false} onPress={() => fromMenu(() => changeCover(false))} />
            <ListRow
              leading="close"
              title="Raftan kaldır"
              danger
              onPress={() =>
                fromMenu(async () => {
                  const sure = await confirm(
                    'Raftan kaldırılsın mı?',
                    `${book.title} rafından çıkar. Notların ve alıntıların da silinir.`,
                    'Kaldır',
                  );
                  if (!sure) return;
                  removeFromLibrary(book.id);
                  showToast('Raftan kaldırıldı');
                  // Not put back on the shelf: it is no longer there.
                  if (router.canGoBack()) router.back();
                  else router.replace('/');
                })
              }
            />
          </ListGroup>
        </Sheet>
        {readingNotes !== null && stuck.length ? (
          <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} style={styles.notesOverlay}>
            <Pressable accessibilityLabel="Kapat" style={StyleSheet.absoluteFill} onPress={() => setReadingNotes(null)} />
            <PostItDeck notes={stuck} start={readingNotes} size={Math.min(280, screen.width - 96)} ground={DIMMED} onDark />
            <Text variant="caption" align="center" style={styles.notesHint}>
              Kapatmak için boşluğa dokun
            </Text>
          </Animated.View>
        ) : null}
      </View>
    </GestureDetector>
  );
}

function journalSummary(entry: Entry | undefined): string {
  if (!entry) return '';
  const parts = [
    entry.notes.length ? `${entry.notes.length} not` : '',
    entry.quotes.length ? `${entry.quotes.length} alıntı` : '',
    entry.photos?.length ? `${entry.photos.length} fotoğraf` : '',
    entry.stickers?.length ? `${entry.stickers.length} çıkartma` : '',
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Henüz boş. Not, alıntı ve fotoğraflarını buraya yapıştır';
}

// One of the book's dates, which can be corrected, or a prompt to add it.
function DateLine({ label, value, empty, onPress }: { label: string; value?: string; empty: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${dayLabel(value)}` : empty}
      accessibilityHint="Tarihi değiştir"
      onPress={onPress}
      hitSlop={spacing.xs}
      style={({ pressed }) => [styles.dateLine, pressed && styles.pressed]}
    >
      {value ? (
        <Text variant="small" color="textSecondary">
          {label}: {dayLabel(value)}
        </Text>
      ) : (
        <Text variant="small" color="accent">
          {empty}
        </Text>
      )}
      <Icon name="edit" size={12} color={value ? 'textMuted' : 'accent'} />
    </Pressable>
  );
}

function Fact({ label, value, divided = false }: { label: string; value: string; divided?: boolean }) {
  return (
    <View style={[styles.fact, divided && styles.factDivider]}>
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
      <Text variant="bodyStrong" numberOfLines={2} align="center">
        {value}
      </Text>
    </View>
  );
}

const styles = themed(() => ({
  center: {
    alignSelf: 'center',
  },
  // A tiny yellow note, tilted, as the row's picture.
  postitMark: {
    width: 26,
    height: 26,
    borderRadius: 2,
    backgroundColor: '#F7DC7C',
    transform: [{ rotate: '-6deg' }],
  },
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    gap: spacing.xl,
  },
  topBar: {
    height: sizes.chip,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  spreadWrap: {
    marginTop: spacing.lg,
  },
  statusBlock: {
    alignItems: 'center',
    gap: spacing.md,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: spacing.lg,
    paddingRight: spacing.md,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.highlight,
  },
  rating: {
    alignItems: 'center',
    gap: 4,
  },
  pressed: {
    opacity: 0.8,
  },
  progressCard: {
    gap: spacing.sm,
  },
  progressHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressTrack: {
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  progressActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  flex: {
    flex: 1,
  },
  pageButton: {
    paddingHorizontal: spacing.lg,
  },
  // Three facts in a row on the page, parted by hairlines, no boxes.
  facts: {
    flexDirection: 'row',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  fact: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.sm,
  },
  factDivider: {
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  dates: {
    gap: 2,
    marginTop: -spacing.md,
    alignItems: 'center',
  },
  dateLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: 2,
  },
  // The post-its, lifted off the page over a dimmed screen.
  notesOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: DIMMED,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  notesHint: {
    color: '#F1E7DA',
  },
  ribbonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ribbons: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  // A ribbon to pick, standing in a little slot.
  ribbonSwatch: {
    width: 26,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.control,
  },
  ribbonOn: {
    backgroundColor: colors.surfacePressed,
  },
  note: {
    gap: spacing.xs,
  },
  sealed: {
    opacity: 0.7,
  },
  friendHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
}));
