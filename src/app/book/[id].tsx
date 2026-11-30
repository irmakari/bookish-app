import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text as RNText, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import {
  BackButton,
  Button,
  confirm,
  Icon,
  type IconName,
  IconButton,
  Screen,
  Sheet,
  showToast,
  StarRating,
  Text,
} from '@/components/ui';
import { bookById, progress, statusLabel } from '@/data/books';
import { shortDate } from '@/data/readingLog';
import { closeBook } from '@/features/book/openBook';
import {
  friendNotesFor,
  isMe,
  leavePostIt,
  person,
  postitsLeftFor,
  postitsOnBook,
  useFeedState,
} from '@/features/feed/feedStore';
import { PostItComposer } from '@/features/feed/PostItComposer';
import { OpenBookSpread, spreadGeometry } from '@/features/book/OpenBookSpread';
import { FinishSheet, PageSheet } from '@/features/library/editors';
import { type Entry, removeFromLibrary, setRating, touch, useEntry } from '@/features/library/libraryStore';
import { StatusSheet } from '@/features/library/StatusSheet';
import { wipeDust } from '@/features/shelf/dustStore';
import { successFeedback } from '@/lib/haptics';
import { genitive } from '@/lib/turkish';
import { colors, fonts, radii, sizes, spacing, themed } from '@/theme';

export default function BookScreen() {
  const { id, from, friend: friendId } = useLocalSearchParams<{ id: string; from?: string; friend?: string }>();
  const screen = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const geometry = spreadGeometry(screen.width, insets.top);
  const entry = useEntry(id);
  const social = useFeedState();
  const book = bookById(id);

  const [statusOpen, setStatusOpen] = useState(false);
  const [pageOpen, setPageOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [writing, setWriting] = useState(false);
  // Opened from someone else's shelf: the reader can stick a note on it.
  const owner = friendId && !isMe(friendId) ? person(friendId) : undefined;

  // Opening a book wipes the dust off its spine.
  useEffect(() => {
    if (!id) return;
    wipeDust(id);
    touch(id);
  }, [id]);

  if (!book) {
    return (
      <Screen>
        <BackButton />
        <View style={styles.missing}>
          <Text variant="heading">Bu kitap bulunamadı</Text>
          <Text color="textSecondary">Raftan kaldırılmış ya da bağlantı eski olabilir.</Text>
          <Button label="Rafıma dön" onPress={() => router.replace('/')} />
        </View>
      </Screen>
    );
  }

  const owned = !!entry;
  const read = progress(book);
  const friendNotes = friendNotesFor(book.id, social);
  const postits = postitsOnBook(book.id, social);
  const myNote = owner ? postitsLeftFor(owner.id, social).find((note) => note.bookId === book.id) : undefined;
  const currentPage = book.page ?? 0;
  // Back to the shelf the book came from: it closes and slides into its slot.
  const goBack = () => {
    if (from === 'shelf' && closeBook(book)) return;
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
  const startSession = () => router.push({ pathname: '/session/[id]', params: { id: book.id } });

  return (
    <GestureDetector gesture={edgeSwipe}>
      <View style={styles.root}>
        <Screen scroll contentStyle={styles.content}>
          {/* The back row and the open book, spaced exactly as the opening animation expects. */}
          <View>
            <View style={styles.topBar}>
              <BackButton onPress={goBack} />
              {owned ? <IconButton icon="more" label="Diğer" onPress={() => setMenuOpen(true)} /> : null}
            </View>
            <View style={styles.spreadWrap}>
              <OpenBookSpread
                book={book}
                pageWidth={geometry.pageWidth}
                onOpenJournal={owned ? openJournal : undefined}
                onClose={goBack}
                ownerName={owner?.name}
              />
            </View>
          </View>

          {owner ? (
            myNote ? (
              <View style={styles.leftBlock}>
                <View style={[styles.postit, { backgroundColor: myNote.color }]}>
                  <View style={styles.tape} />
                  <RNText style={styles.postitText}>{myNote.text}</RNText>
                  <RNText style={styles.postitSign}>— sen, {genitive(owner.name)} rafına</RNText>
                </View>
                <Button variant="secondary" label="Notu değiştir" onPress={() => setWriting(true)} />
              </View>
            ) : (
              <View style={styles.leftBlock}>
                <Button label="Post-it bırak" onPress={() => setWriting(true)} />
                <Text variant="small" color="textSecondary" align="center">
                  {genitive(owner.name)} rafındaki bu kitaba not yapıştır: “bunu ben de sevdim”
                </Text>
              </View>
            )
          ) : null}

          {owned ? (
            <View style={styles.statusBlock}>
              <Pressable
                accessibilityRole="button"
                accessibilityHint="Durumu değiştir"
                onPress={() => setStatusOpen(true)}
                style={({ pressed }) => [styles.statusPill, pressed && styles.pressed]}
              >
                <Text variant="label" color="textOnAccent">
                  {statusLabel[book.status]}
                </Text>
                <Icon name="chevronRight" size={14} color="textOnAccent" strokeWidth={2} />
              </Pressable>
              {book.status === 'read' || book.status === 'dnf' ? (
                <View style={styles.rating}>
                  <StarRating value={book.rating} onChange={(value) => setRating(book.id, value)} />
                  <Text variant="caption" color="textMuted">
                    {book.rating ? 'Puanını değiştirmek için dokun' : 'Puan vermek için dokun'}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : (
            <Button variant={owner ? 'secondary' : 'primary'} label="Rafıma ekle" onPress={() => setStatusOpen(true)} />
          )}

          {owned && (book.status === 'reading' || book.status === 'dnf') ? (
            <View style={styles.progressCard}>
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
                Sayfa {currentPage} / {book.pages} · {book.pages - currentPage} sayfa kaldı
              </Text>
              <View style={styles.progressActions}>
                <Button
                  label={book.status === 'dnf' ? 'Devam et' : 'Okumaya başla'}
                  onPress={startSession}
                  style={styles.flex}
                />
                <Button variant="secondary" label="Sayfa" onPress={() => setPageOpen(true)} style={styles.pageButton} />
              </View>
            </View>
          ) : null}

          {owned && book.status === 'tbr' ? (
            <Button variant="secondary" label="Okumaya başla" onPress={startSession} />
          ) : null}

          <View style={styles.facts}>
            <Fact label="Sayfa" value={String(book.pages)} />
            <Fact label="Yıl" value={book.year ? String(book.year) : '—'} divided />
            <Fact label="Yayınevi" value={book.publisher || '—'} divided />
          </View>

          {entry ? (
            <View style={styles.dates}>
              <Text variant="small" color="textSecondary">
                Rafına eklendi: {shortDate(entry.addedAt)}
              </Text>
              {entry.startedAt ? (
                <Text variant="small" color="textSecondary">
                  Başladın: {shortDate(entry.startedAt)}
                </Text>
              ) : null}
              {entry.finishedAt ? (
                <Text variant="small" color="textSecondary">
                  Bitirdin: {shortDate(entry.finishedAt)}
                </Text>
              ) : null}
            </View>
          ) : null}

          {postits.map((item) => (
            <View key={item.id} style={[styles.postit, { backgroundColor: item.color }]}>
              <View style={styles.tape} />
              <RNText style={styles.postitText}>{item.text}</RNText>
              <RNText style={styles.postitSign}>— {item.friend.name}, rafına bıraktı</RNText>
            </View>
          ))}

          {owned ? (
            <Pressable
              accessibilityRole="button"
              onPress={openJournal}
              style={({ pressed }) => [styles.journalCard, pressed && styles.pressedCard]}
            >
              <View style={styles.journalIcon}>
                <Icon name="book" size={20} />
              </View>
              <View style={styles.flex}>
                <Text variant="bodyStrong">Defterim</Text>
                <Text variant="small" color="textSecondary">
                  {journalSummary(entry)}
                </Text>
              </View>
              <Icon name="chevronRight" size={18} color="textMuted" />
            </Pressable>
          ) : null}

          {friendNotes.length ? (
            <View style={styles.section}>
              <Text variant="heading">Arkadaşlarının notları</Text>
              {friendNotes.map((item) => {
                const open = book.status === 'read' || item.page <= currentPage;
                return (
                  <View key={item.id} style={[styles.note, !open && styles.sealed]}>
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
                  </View>
                );
              })}
            </View>
          ) : null}
        </Screen>

        {owner && writing ? (
          <PostItComposer
            book={book}
            friendName={owner.name}
            initial={myNote}
            onCancel={() => setWriting(false)}
            onLeave={(text, color) => {
              leavePostIt({ to: owner.id, bookId: book.id, text, color });
              successFeedback();
              setWriting(false);
              showToast(`Notun ${genitive(owner.name)} rafına yapıştı`);
            }}
          />
        ) : null}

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
        <Sheet visible={menuOpen} onClose={() => setMenuOpen(false)} title={book.title}>
          <View style={styles.menu}>
            <MenuRow
              icon="feed"
              label="İnceleme paylaş"
              onPress={() => {
                setMenuOpen(false);
                router.push({ pathname: '/compose', params: { kind: 'review', bookId: book.id } });
              }}
            />
            <MenuRow
              icon="edit"
              label="Durumu değiştir"
              onPress={() => {
                setMenuOpen(false);
                setStatusOpen(true);
              }}
            />
            <MenuRow
              icon="close"
              label="Raftan kaldır"
              danger
              onPress={async () => {
                setMenuOpen(false);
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
              }}
            />
          </View>
        </Sheet>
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

function MenuRow({
  icon,
  label,
  danger = false,
  onPress,
}: {
  icon: IconName;
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && styles.pressedCard]}
    >
      <Icon name={icon} size={20} color={danger ? 'danger' : 'text'} />
      <Text variant="bodyStrong" color={danger ? 'danger' : 'text'}>
        {label}
      </Text>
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
  leftBlock: {
    gap: spacing.md,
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
  missing: {
    gap: spacing.md,
    paddingTop: spacing.xl,
  },
  spreadWrap: {
    marginTop: spacing.lg,
  },
  journalCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  journalIcon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverStage: {
    alignItems: 'center',
    paddingTop: spacing.sm,
    marginTop: -spacing.md,
    // The cover stands on the page itself, lifted by its own shadow.
    shadowColor: colors.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 12 },
  },
  titleBlock: {
    gap: spacing.xs,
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
    height: 36,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  rating: {
    alignItems: 'center',
    gap: 4,
  },
  pressed: {
    opacity: 0.8,
  },
  pressedCard: {
    backgroundColor: colors.surfacePressed,
  },
  progressCard: {
    gap: spacing.sm,
    padding: spacing.xl - 4,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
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
  postit: {
    alignSelf: 'center',
    width: 240,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    backgroundColor: '#F7DC7C',
    transform: [{ rotate: '-2deg' }],
    shadowColor: '#2A1F1A',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 2, height: 6 },
  },
  tape: {
    position: 'absolute',
    top: -8,
    left: 90,
    width: 60,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.55)',
  },
  postitText: {
    fontFamily: fonts.hand,
    fontSize: 22,
    lineHeight: 26,
    color: '#3B2A20',
  },
  postitSign: {
    fontFamily: fonts.handStrong,
    fontSize: 17,
    color: '#5B3A29',
    textAlign: 'right',
    marginTop: spacing.sm,
  },
  section: {
    gap: spacing.md,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  empty: {
    flexDirection: 'row',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radii.control,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  note: {
    gap: spacing.xs,
    padding: spacing.xl - 4,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  sealed: {
    opacity: 0.7,
  },
  friendHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quote: {
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radii.frame,
  },
  quotePhoto: {
    height: 140,
    borderRadius: radii.control,
  },
  quoteActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  quoteAction: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
  },
  quoteActionText: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
  },
  menu: {
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
}));
