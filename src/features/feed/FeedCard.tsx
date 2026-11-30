import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, Text as RNText, View } from 'react-native';

import { Avatar, confirm, Icon, Sheet, showToast, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import type { FeedItem, Friend } from '@/data/feed';
import { BookCover } from '@/features/book/BookCover';
import { hidePost, deletePost, isMe, isMine, toggleLike, useFeedState } from '@/features/feed/feedStore';
import { setStatus, useLibrary } from '@/features/library/libraryStore';
import { tapFeedback } from '@/lib/haptics';
import { colors, fonts, radii, spacing, themed } from '@/theme';

const openBook = (book: Book) => router.push({ pathname: '/book/[id]', params: { id: book.id } });
const visit = (friend: Friend) =>
  isMe(friend.id) ? router.navigate('/profile') : router.push({ pathname: '/friend/[id]', params: { id: friend.id } });

export function FeedCard({ item, detail = false }: { item: FeedItem; detail?: boolean }) {
  switch (item.kind) {
    case 'finished':
      return (
        <Shell item={item} action={isMine(item) ? 'bir inceleme paylaştı' : 'bir kitabı bitirdi'}>
          <Pressable accessibilityRole="button" onPress={() => openBook(item.book)} style={styles.bookRow}>
            <BookCover book={item.book} width={64} />
            <View style={styles.bookText}>
              <Text variant="bookTitleSmall">{item.book.title}</Text>
              <Text variant="small" color="textSecondary">
                {item.book.author}
              </Text>
              <Stars rating={item.rating} />
            </View>
          </Pressable>
          {item.review ? <Text>{item.review}</Text> : null}
          <Actions item={item} book={item.book} detail={detail} />
        </Shell>
      );

    case 'quote':
      return (
        <Shell item={item} action="bir alıntı paylaştı">
          <Pressable
            accessibilityRole="button"
            onPress={() => openBook(item.book)}
            style={[styles.quote, { backgroundColor: item.book.spine }]}
          >
            <RNText style={[styles.quoteMark, { color: item.book.ink }]}>“</RNText>
            <Text variant="quote" style={{ color: item.book.ink }}>
              {item.quote}
            </Text>
            <View style={styles.quoteFoot}>
              <View style={[styles.quoteRule, { backgroundColor: item.book.ink }]} />
              <Text variant="label" style={{ color: item.book.ink, opacity: 0.9 }}>
                {item.book.title} · s. {item.page}
              </Text>
            </View>
          </Pressable>
          <Actions item={item} book={item.book} detail={detail} />
        </Shell>
      );

    case 'update':
      return (
        <Shell item={item} action="okuduğu kitaptan yazdı">
          <Pressable accessibilityRole="button" onPress={() => openBook(item.book)} style={styles.bookRow}>
            <BookCover book={item.book} width={48} />
            <View style={styles.bookText}>
              <Text variant="bookTitleSmall">{item.book.title}</Text>
              <Text variant="small" color="textSecondary">
                Sayfa {item.page} / {item.book.pages}
              </Text>
              <View style={styles.updateTrack}>
                <View
                  style={[styles.updateFill, { width: `${Math.min(100, Math.round((item.page / item.book.pages) * 100))}%` }]}
                />
              </View>
            </View>
          </Pressable>
          {item.text ? <Text>{item.text}</Text> : null}
          <Actions item={item} book={item.book} detail={detail} />
        </Shell>
      );

    case 'shelf':
      return (
        <Shell item={item} action={`rafına ${item.books.length} kitap ekledi`}>
          <MiniShelf books={item.books} />
          <Actions item={item} detail={detail} />
        </Shell>
      );

    case 'started':
      return (
        <Shell item={item} action="yeni bir kitaba başladı">
          <View style={styles.bookRow}>
            <Pressable accessibilityRole="button" onPress={() => openBook(item.book)}>
              <BookCover book={item.book} width={64} />
            </Pressable>
            <View style={styles.bookText}>
              <Text variant="bookTitleSmall">{item.book.title}</Text>
              <Text variant="small" color="textSecondary">
                {item.book.author} · {item.book.pages} sayfa
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  tapFeedback();
                  setStatus(item.book.id, 'tbr');
                  showToast(`${item.friend.name} ile birlikte okuma isteği gönderildi`);
                }}
                style={({ pressed }) => [styles.buddy, pressed && styles.pressed]}
                hitSlop={6}
              >
                <Icon name="friends" size={16} color="accent" />
                <Text variant="label" color="accent">
                  Birlikte oku
                </Text>
              </Pressable>
            </View>
          </View>
          <Actions item={item} book={item.book} detail={detail} />
        </Shell>
      );

    case 'postit':
      return (
        <View style={styles.post}>
          <Pressable accessibilityRole="button" onPress={() => visit(item.friend)}>
            <Avatar uri={item.friend.avatarUri} name={item.friend.name} size={40} />
          </Pressable>
          <View style={styles.postBody}>
            <Pressable onPress={() => visit(item.friend)} style={styles.headText}>
              <Text variant="label" numberOfLines={1}>
                {item.friend.name}{' '}
                <Text variant="label" color="textMuted">
                  · {item.when}
                </Text>
              </Text>
              <Text variant="small" color="textSecondary">
                senin rafına bir not bıraktı
              </Text>
            </Pressable>
            <View style={styles.postitStage}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.book.title}
                onPress={() => openBook(item.book)}
                style={[styles.postitSpine, { backgroundColor: item.book.spine }]}
              >
                <RNText numberOfLines={1} style={[styles.postitSpineTitle, { color: item.book.ink }]}>
                  {item.book.title}
                </RNText>
              </Pressable>
              <View style={styles.postit}>
                <View style={styles.postitTape} />
                <RNText style={styles.postitText}>{item.note}</RNText>
                <RNText style={styles.postitSign}>— {item.friend.name}</RNText>
              </View>
            </View>
          </View>
        </View>
      );
  }
}

// The frame every post shares: who, did what, when, and a menu.
function Shell({ item, action, children }: { item: FeedItem; action: string; children: ReactNode }) {
  const friend = item.friend;
  const [menu, setMenu] = useState(false);
  const mine = isMine(item);
  return (
    <View style={styles.post}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={mine ? 'Profiline git' : 'Rafını ziyaret et'}
        onPress={() => visit(friend)}
      >
        <Avatar uri={friend.avatarUri} name={friend.name} size={40} />
      </Pressable>
      <View style={styles.postBody}>
        <View style={styles.headRow}>
          <Pressable onPress={() => visit(friend)} style={styles.headText}>
            <Text variant="label" numberOfLines={1}>
              {mine ? 'Sen' : friend.name}{' '}
              <Text variant="label" color="textMuted">
                @{friend.handle} · {item.when}
              </Text>
            </Text>
            <Text variant="small" color="textSecondary">
              {action}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Gönderi seçenekleri" hitSlop={10} onPress={() => setMenu(true)}>
            <Icon name="more" size={18} color="textMuted" />
          </Pressable>
        </View>
        {children}
      </View>
      <Sheet visible={menu} onClose={() => setMenu(false)} title="Gönderi">
        <View style={styles.menu}>
          {mine ? (
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}
              onPress={async () => {
                setMenu(false);
                if (await confirm('Gönderi silinsin mi?', 'Bu gönderi akıştan kalıcı olarak kalkar.', 'Sil')) {
                  deletePost(item.id);
                  showToast('Gönderi silindi');
                  if (router.canGoBack() && router.canDismiss?.()) router.back();
                }
              }}
            >
              <Icon name="close" size={20} color="danger" />
              <Text variant="bodyStrong" color="danger">
                Gönderiyi sil
              </Text>
            </Pressable>
          ) : (
            <>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}
                onPress={() => {
                  setMenu(false);
                  visit(friend);
                }}
              >
                <Icon name="shelf" size={20} />
                <Text variant="bodyStrong">{friend.name} rafını ziyaret et</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [styles.menuRow, pressed && styles.menuPressed]}
                onPress={() => {
                  setMenu(false);
                  hidePost(item.id);
                  showToast('Gönderi akışından gizlendi');
                }}
              >
                <Icon name="close" size={20} />
                <Text variant="bodyStrong">Bu gönderiyi gizle</Text>
              </Pressable>
            </>
          )}
        </View>
      </Sheet>
    </View>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <View style={styles.stars}>
      {Array.from({ length: 5 }, (_, index) => (
        <Icon key={index} name="star" size={14} filled={index < rating} color="accent" />
      ))}
    </View>
  );
}

// Like, comment, and put the book on your own shelf.
function Actions({ item, book, detail }: { item: FeedItem; book?: Book; detail: boolean }) {
  const feedState = useFeedState();
  const library = useLibrary();
  const liked = feedState.liked.includes(item.id);
  const baseLikes = 'likes' in item ? item.likes : 0;
  // Always the comments actually there, so the count matches the list.
  const comments = feedState.comments[item.id]?.length ?? 0;
  const owned = book ? !!library.entries[book.id] : false;
  const openComments = () => {
    if (!detail) router.push({ pathname: '/post/[id]', params: { id: item.id } });
  };

  return (
    <View style={styles.actions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={liked ? 'Beğeniyi geri al' : 'Beğen'}
        accessibilityState={{ selected: liked }}
        onPress={() => {
          tapFeedback();
          toggleLike(item.id);
        }}
        style={styles.action}
        hitSlop={8}
      >
        <Icon name="heart" size={20} filled={liked} color={liked ? 'danger' : 'textSecondary'} />
        <Text variant="label" color="textSecondary">
          {baseLikes + (liked ? 1 : 0)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Yorumlar"
        onPress={openComments}
        style={styles.action}
        hitSlop={8}
      >
        <Icon name="comment" size={20} color="textSecondary" />
        <Text variant="label" color="textSecondary">
          {comments}
        </Text>
      </Pressable>
      <View style={styles.flex} />
      {book ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: owned }}
          onPress={() => {
            tapFeedback();
            if (owned) {
              openBook(book);
              return;
            }
            setStatus(book.id, 'tbr');
            showToast(`${book.title} rafına eklendi`);
          }}
          style={({ pressed }) => [styles.save, pressed && styles.pressed]}
          hitSlop={8}
        >
          <Icon name={owned ? 'check' : 'bookmark'} size={18} color={owned ? 'accent' : 'textSecondary'} filled={false} />
          <Text variant="label" color={owned ? 'accent' : 'textSecondary'}>
            {owned ? 'Rafında' : 'Rafıma ekle'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// A friend's newest books, standing on a little shelf of their own.
function MiniShelf({ books }: { books: Book[] }) {
  return (
    <View style={styles.miniCase}>
      <View style={styles.miniRow}>
        {books.map((book, index) => {
          const width = Math.min(44, Math.max(28, 18 + book.pages / 30));
          const height = 108 + ((index * 17) % 22);
          const run = height * 0.82;
          return (
            <Pressable
              key={book.id}
              accessibilityRole="button"
              accessibilityLabel={book.title}
              onPress={() => openBook(book)}
              style={({ pressed }) => [
                styles.miniSpine,
                { backgroundColor: book.spine, width, height },
                pressed && { transform: [{ translateY: -6 }] },
              ]}
            >
              {/* A box the length of the spine, turned, so the title is not cut to the spine's width. */}
              <View style={[styles.miniTitleBox, { width: run, left: (width - run) / 2, top: height / 2 - 7 }]}>
                <RNText
                  numberOfLines={1}
                  style={[styles.miniTitle, { color: book.ink, fontSize: Math.min(11, run / (book.title.length * 0.6)) }]}
                >
                  {book.title}
                </RNText>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.miniBoard} />
    </View>
  );
}

const styles = themed(() => ({
  // A post: avatar in its own column, everything else beside it, and a
  // hairline under it, as in a timeline.
  post: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  postBody: {
    flex: 1,
    gap: spacing.md,
  },
  card: {
    gap: spacing.lg,
    padding: spacing.xl - 4,
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  head: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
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
  menuPressed: {
    backgroundColor: colors.surfacePressed,
  },
  updateTrack: {
    alignSelf: 'stretch',
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
    marginTop: 4,
  },
  updateFill: {
    height: '100%',
    borderRadius: radii.pill,
    backgroundColor: colors.accent,
  },
  headText: {
    flex: 1,
    gap: 0,
  },
  bookRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'center',
  },
  bookText: {
    flex: 1,
    gap: 4,
    alignItems: 'flex-start',
  },
  stars: {
    flexDirection: 'row',
    gap: 2,
    marginTop: 2,
  },
  quote: {
    gap: spacing.md,
    padding: spacing.xl,
    paddingTop: spacing.lg,
    borderRadius: radii.control,
  },
  quoteMark: {
    fontFamily: fonts.serifBold,
    fontSize: 56,
    lineHeight: 56,
    marginBottom: -spacing.lg,
    opacity: 0.6,
  },
  quoteFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  quoteRule: {
    width: 18,
    height: 1,
    opacity: 0.7,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flex: {
    flex: 1,
  },
  save: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pressed: {
    opacity: 0.7,
  },
  buddy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xs,
  },
  miniCase: {
    paddingTop: spacing.lg,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.control,
    backgroundColor: colors.caseBack,
    overflow: 'hidden',
  },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
  },
  miniSpine: {
    borderTopLeftRadius: 2.5,
    borderTopRightRadius: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  miniTitleBox: {
    position: 'absolute',
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '90deg' }],
  },
  miniTitle: {
    fontFamily: fonts.serif,
    lineHeight: 14,
  },
  miniBoard: {
    height: 10,
    marginHorizontal: -spacing.lg,
    backgroundColor: colors.caseShelf,
  },
  postitStage: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.lg,
    paddingVertical: spacing.sm,
  },
  postitSpine: {
    width: 34,
    height: 150,
    borderRadius: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  postitSpineTitle: {
    width: 130,
    textAlign: 'center',
    fontFamily: fonts.serif,
    fontSize: 12,
    transform: [{ rotate: '90deg' }],
  },
  postit: {
    width: 170,
    minHeight: 150,
    padding: spacing.lg,
    paddingTop: spacing.xl,
    backgroundColor: '#F7DC7C',
    transform: [{ rotate: '-4deg' }],
    shadowColor: '#2A1F1A',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 2, height: 6 },
    justifyContent: 'space-between',
  },
  postitTape: {
    position: 'absolute',
    top: -8,
    alignSelf: 'center',
    left: 55,
    width: 60,
    height: 18,
    backgroundColor: 'rgba(255,255,255,0.55)',
    transform: [{ rotate: '3deg' }],
  },
  postitText: {
    fontFamily: fonts.hand,
    fontSize: 21,
    lineHeight: 24,
    color: '#3B2A20',
  },
  postitSign: {
    fontFamily: fonts.handStrong,
    fontSize: 18,
    color: '#5B3A29',
    textAlign: 'right',
    marginTop: spacing.sm,
  },
}));
