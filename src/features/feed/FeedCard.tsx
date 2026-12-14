import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Pressable, Text as RNText, View } from 'react-native';

import { Avatar, confirm, Icon, ListGroup, ListRow, Sheet, showToast, Text } from '@/components/ui';
import type { Book } from '@/data/books';
import type { FeedItem, Friend } from '@/data/feed';
import { inkFor } from '@/features/book/spineColours';
import { BookCover } from '@/features/book/BookCover';
import type { Planner } from '@/data/planner';
import { PlannerSpread } from '@/features/planner/PlannerViews';
import { usePlanner } from '@/features/planner/plannerStore';
import { canEdit, hidePost, deletePost, isMe, isMine, isReading, toggleLike, useFeedState } from '@/features/feed/feedStore';
import { setStatus, useLibrary } from '@/features/library/libraryStore';
import { confirmBlock, SafetySheet, type SafetyTarget } from '@/features/safety/SafetySheet';
import { isAhead, sealedLine } from '@/features/spoiler/spoiler';
import { tapFeedback } from '@/lib/haptics';
import { goToTab } from '@/lib/navigation';
import { colors, fonts, radii, spacing, themed } from '@/theme';
import { t } from '@/i18n';

// Spoiler seals the reader has opened this session, by post id.
const openedSeals = new Set<string>();

const openBook = (book: Book) => router.push({ pathname: '/book/[id]', params: { id: book.id } });
const openPost = (item: FeedItem) => router.push({ pathname: '/post/[id]', params: { id: item.id } });
export const visit = (friend: Friend) =>
  isMe(friend.id) ? goToTab('/profile') : router.push({ pathname: '/friend/[id]', params: { id: friend.id } });

// On its own page a post is the main thing on screen, so it reads larger.
const scale = (detail: boolean) =>
  detail
    ? ({ cover: 88, coverSmall: 64, meta: 'body', title: styles.bookTitleBig, text: styles.textBig } as const)
    : ({ cover: 64, coverSmall: 48, meta: 'small', title: undefined, text: styles.textFeed } as const);

export function FeedCard({ item, detail = false }: { item: FeedItem; detail?: boolean }) {
  const size = scale(detail);
  const library = useLibrary();
  // A quote or a note from further on in a book the reader is reading stays
  // closed until they open it (the same rule as the club chat).
  // Once opened it stays open, in the feed and on the post's own page.
  // A review its writer marked as a spoiler stays closed the same way for
  // anyone who has not finished the book.
  const [opened, setOpened] = useState(() => openedSeals.has(item.id));
  const open = () => {
    openedSeals.add(item.id);
    setOpened(true);
  };
  const closed = !opened && !isMine(item);
  const seal =
    closed && (item.kind === 'quote' || item.kind === 'update') && isAhead(item.page, library.entries[item.book.id]) ? (
      <Sealed line={sealedLine(item.page)} label={t().post.sealedA11y(item.page)} onOpen={open} />
    ) : closed && item.kind === 'finished' && item.spoiler && library.entries[item.book.id]?.status !== 'read' ? (
      <Sealed line={t().post.spoilerLine} label={t().post.spoilerA11y} onOpen={open} />
    ) : null;
  // The reader's own posts are told to them: "Sen · bir alıntı paylaştın".
  const said = isMine(item) ? t().post.mine : t().post;
  switch (item.kind) {
    case 'finished':
      return (
        <Shell item={item} action={isMine(item) ? t().post.mine.sharedReview : t().post.finished} detail={detail}>
          <Pressable accessibilityRole="button" onPress={() => openBook(item.book)} style={styles.bookRow}>
            <BookCover book={item.book} width={size.cover} />
            <View style={styles.bookText}>
              <Text variant="bookTitleSmall" style={size.title}>
                {item.book.title}
              </Text>
              <Text variant={size.meta} color="textSecondary">
                {item.book.author}
              </Text>
              <Stars rating={item.rating} />
            </View>
          </Pressable>
          {item.review ? (seal ?? <Text style={size.text}>{item.review}</Text>) : null}
          <Actions item={item} book={item.book} detail={detail} />
        </Shell>
      );

    case 'quote': {
      // The colour its writer picked, or the book's own.
      const card = item.color ?? item.book.spine;
      const ink = item.color ? inkFor(item.color) : item.book.ink;
      return (
        <Shell item={item} action={said.sharedQuote} detail={detail}>
          {seal ?? (
            <Pressable
              accessibilityRole="button"
              onPress={() => openBook(item.book)}
              style={[styles.quote, { backgroundColor: card }]}
            >
              <RNText style={[styles.quoteMark, { color: ink }]}>“</RNText>
              <Text variant="quote" style={[detail && styles.quoteBig, { color: ink }]}>
                {item.quote}
              </Text>
              <View style={styles.quoteFoot}>
                <View style={[styles.quoteRule, { backgroundColor: ink }]} />
                <Text variant="bookTitleSmall" style={[styles.quoteBook, detail && styles.quoteBookBig, { color: ink }]}>
                  {item.book.title}
                  {item.page ? (
                    <Text variant={detail ? 'small' : 'label'} style={{ color: ink }}>
                      {`  ·  ${t().common.page(item.page)}`}
                    </Text>
                  ) : null}
                </Text>
              </View>
            </Pressable>
          )}
          <Actions item={item} book={item.book} detail={detail} />
        </Shell>
      );
    }

    case 'thought':
      return (
        <Shell item={item} action={said.sharedThought} detail={detail}>
          <Text style={size.text}>{item.text}</Text>
          {item.book ? <BookLine book={item.book} /> : null}
          <Actions item={item} book={item.book} detail={detail} />
        </Shell>
      );

    case 'update':
      return (
        <Shell item={item} action={said.update} detail={detail}>
          <Pressable accessibilityRole="button" onPress={() => openBook(item.book)} style={styles.bookRow}>
            <BookCover book={item.book} width={size.coverSmall} />
            <View style={styles.bookText}>
              <Text variant="bookTitleSmall" style={size.title}>
                {item.book.title}
              </Text>
              <Text variant={size.meta} color="textSecondary">
                {t().post.pageOf(item.page, item.book.pages)}
              </Text>
              <View style={styles.updateTrack}>
                <View
                  style={[
                    styles.updateFill,
                    { width: `${Math.min(100, Math.round((item.page / item.book.pages) * 100))}%` },
                  ]}
                />
              </View>
            </View>
          </Pressable>
          {item.text ? (seal ?? <Text style={size.text}>{item.text}</Text>) : null}
          <Actions item={item} book={item.book} detail={detail} />
        </Shell>
      );

    case 'shelf':
      return (
        <Shell item={item} action={said.addedBooks(item.books.length)} detail={detail}>
          <MiniShelf books={item.books} />
          <Actions item={item} detail={detail} />
        </Shell>
      );

    case 'planner':
      return (
        <Shell item={item} action={said.sharedPlanner} detail={detail}>
          <PlannerBody planner={item.planner} meta={size.meta} onPress={detail ? undefined : () => openPost(item)} />
          <Actions item={item} detail={detail} />
        </Shell>
      );

    case 'started':
      return (
        <Shell item={item} action={said.started} detail={detail}>
          <View style={styles.bookRow}>
            <Pressable accessibilityRole="button" onPress={() => openBook(item.book)}>
              <BookCover book={item.book} width={size.cover} />
            </Pressable>
            <View style={styles.bookText}>
              <Text variant="bookTitleSmall" style={size.title}>
                {item.book.title}
              </Text>
              <Text variant={size.meta} color="textSecondary">
                {t().post.authorPages(item.book.author, item.book.pages)}
              </Text>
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
            <View style={styles.headRow}>
              <Pressable onPress={() => visit(item.friend)} style={styles.headText}>
                <Text variant="bodyStrong" style={styles.nameFeed} numberOfLines={1}>
                  {item.friend.name}{' '}
                  <Text variant="small" color="textMuted">
                    · {item.when}
                  </Text>
                </Text>
                <Text variant="small" color="textSecondary" style={styles.actionFeed}>
                  {t().post.leftPostit}
                </Text>
              </Pressable>
              <PostItMenu id={item.id} friend={item.friend} />
            </View>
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

// A friend's post-it on the reader's shelf: report it, or block whoever left it.
function PostItMenu({ id, friend }: { id: string; friend: Friend }) {
  const [menu, setMenu] = useState(false);
  const [reportNext, setReportNext] = useState<SafetyTarget | null>(null);
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={t().post.postitOptions} hitSlop={10} onPress={() => setMenu(true)}>
        <Icon name="more" size={18} color="textMuted" />
      </Pressable>
      <Sheet
        visible={menu}
        onClose={() => setMenu(false)}
        onHidden={() => {
          if (reportNext) setReporting(reportNext);
          setReportNext(null);
        }}
        title={t().post.postit}
      >
        <ListGroup>
          <ListRow
            leading="flag"
            title={t().post.reportPostit}
            chevron={false}
            onPress={() => {
              setReportNext({ kind: 'postit', id, person: friend });
              setMenu(false);
            }}
          />
          <ListRow
            leading="block"
            title={t().post.block(friend.name)}
            danger
            chevron={false}
            onPress={() => {
              setMenu(false);
              void confirmBlock(friend);
            }}
          />
        </ListGroup>
      </Sheet>
      <SafetySheet target={reporting} onClose={() => setReporting(null)} />
    </>
  );
}

// A quote or note from further on than the reader, closed until tapped.
// The book a thought is about, small, under its words.
function BookLine({ book }: { book: Book }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => openBook(book)}
      style={({ pressed }) => [styles.bookLine, pressed && styles.pressed]}
    >
      <BookCover book={book} width={28} />
      <View style={styles.bookText}>
        <Text variant="bookTitleSmall" numberOfLines={1} style={styles.bookLineTitle}>
          {book.title}
        </Text>
        <Text variant="small" color="textSecondary" numberOfLines={1}>
          {book.author}
        </Text>
      </View>
    </Pressable>
  );
}

function Sealed({ line, label, onOpen }: { line: string; label: string; onOpen: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onOpen}
      style={({ pressed }) => [styles.sealed, pressed && styles.sealedPressed]}
    >
      <View style={styles.sealedLine}>
        <Icon name="lock" size={14} color="textMuted" />
        <Text variant="small" color="textSecondary">
          {line}
        </Text>
      </View>
      <Text variant="caption" color="accent">
        {t().post.tapToShow}
      </Text>
    </Pressable>
  );
}

// The frame every post shares: who, did what, when, and a menu.
// Only the avatar and the name lead to the person; anywhere else on the post
// opens the post itself, except the books and buttons in it.
function Shell({
  item,
  action,
  detail,
  children,
}: {
  item: FeedItem;
  action: string;
  detail: boolean;
  children: ReactNode;
}) {
  const friend = item.friend;
  const [menu, setMenu] = useState(false);
  const [reporting, setReporting] = useState<SafetyTarget | null>(null);
  // The report sheet opens once the menu has gone: iOS shows one sheet at a time.
  const [reportNext, setReportNext] = useState<SafetyTarget | null>(null);
  const mine = isMine(item);
  const reading = useReadingNow(item);
  const avatar = (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={mine ? t().post.goToProfile : t().post.visitShelf}
      onPress={() => visit(friend)}
      // Only as big as the picture: stretched down the post's left side, it
      // took taps on the empty space under it to the person too.
      style={styles.avatar}
    >
      <Avatar uri={friend.avatarUri} name={friend.name} size={detail ? 48 : 40} />
    </Pressable>
  );
  // On its own page the post runs the full width under its header; in the
  // feed it sits beside the avatar, as in a timeline.
  return (
    <View style={detail ? styles.postDetail : styles.post}>
      {detail ? null : (
        <View>
          {avatar}
          {/* The space under the avatar opens the post, like the rest of it. */}
          <Pressable accessible={false} onPress={() => openPost(item)} style={styles.underAvatar} />
        </View>
      )}
      <Pressable
        accessibilityHint={detail ? undefined : t().post.openPost}
        disabled={detail}
        onPress={() => openPost(item)}
        style={[styles.postBody, detail && styles.postBodyDetail]}
      >
        <View style={[styles.headRow, detail && styles.headRowDetail]}>
          {detail ? avatar : null}
          <View style={styles.headText}>
            <Pressable onPress={() => visit(friend)} style={styles.name}>
              <Text variant={detail ? 'subheading' : 'bodyStrong'} style={detail ? undefined : styles.nameFeed} numberOfLines={1}>
                {mine ? t().common.you : friend.name}{' '}
                <Text variant="small" color="textMuted">
                  @{friend.handle} · {item.when}
                  {'edited' in item && item.edited ? ` · ${t().post.edited}` : ''}
                </Text>
              </Text>
            </Pressable>
            <Text variant={detail ? 'body' : 'small'} color="textSecondary" style={detail ? undefined : styles.actionFeed}>
              {action}
              {reading ? (
                <Text variant={detail ? 'body' : 'small'} color="accent" style={detail ? undefined : styles.actionFeed}>
                  {mine ? t().post.readingNowMine : t().post.readingNow}
                </Text>
              ) : null}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t().post.options}
            hitSlop={10}
            onPress={() => setMenu(true)}
          >
            <Icon name="more" size={18} color="textMuted" />
          </Pressable>
        </View>
        {children}
      </Pressable>
      <Sheet
        visible={menu}
        onClose={() => setMenu(false)}
        onHidden={() => {
          if (reportNext) setReporting(reportNext);
          setReportNext(null);
        }}
        title={t().post.menuTitle}
      >
        <ListGroup>
          {mine && (canEdit(item) || item.kind === 'planner') ? (
            <ListRow
              leading="edit"
              title={t().post.edit}
              chevron={false}
              onPress={() => {
                setMenu(false);
                // A planner's post shows the planner: it is the planner that changes.
                if (item.kind === 'planner') {
                  router.push({ pathname: '/add/planner', params: { editId: item.planner.id } });
                } else {
                  router.push({ pathname: '/compose', params: { editId: item.id } });
                }
              }}
            />
          ) : null}
          {mine ? (
            <ListRow
              leading="close"
              title={t().post.deletePost}
              danger
              onPress={async () => {
                setMenu(false);
                if (await confirm(t().post.deleteTitle, t().post.deleteBody, t().common.delete)) {
                  deletePost(item.id);
                  showToast(t().post.deleted);
                  // In the feed the reader stays where they are; only the
                  // post's own page has nothing left to show.
                  if (detail && router.canGoBack()) router.back();
                }
              }}
            />
          ) : (
            <>
              <ListRow
                leading="shelf"
                title={t().post.visitNamed(friend.name)}
                chevron={false}
                onPress={() => {
                  setMenu(false);
                  visit(friend);
                }}
              />
              <ListRow
                leading="close"
                title={t().post.hide}
                chevron={false}
                onPress={() => {
                  setMenu(false);
                  hidePost(item.id);
                  showToast(t().post.hidden);
                  // On the post's own page there is nothing left to show.
                  if (detail && router.canGoBack()) router.back();
                }}
              />
              <ListRow
                leading="flag"
                title={item.kind === 'postit' ? t().post.reportPostit : t().post.report}
                chevron={false}
                onPress={() => {
                  setMenu(false);
                  setReportNext({ kind: item.kind === 'postit' ? 'postit' : 'post', id: item.id, person: friend });
                }}
              />
              <ListRow
                leading="block"
                title={t().post.block(friend.name)}
                danger
                chevron={false}
                onPress={() => {
                  setMenu(false);
                  void confirmBlock(friend);
                }}
              />
            </>
          )}
        </ListGroup>
      </Sheet>
      <SafetySheet target={reporting} onClose={() => setReporting(null)} />
    </View>
  );
}

// Whether the one who posted is reading the post's book right now.
function useReadingNow(item: FeedItem): boolean {
  const feedState = useFeedState();
  const library = useLibrary();
  if (!('book' in item) || !item.book) return false;
  if (isMine(item)) return library.entries[item.book.id]?.status === 'reading';
  return isReading(item.friend.id, item.book.id, feedState);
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
    if (!detail) openPost(item);
  };

  return (
    <View style={[styles.actions, detail && styles.actionsDetail]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={liked ? t().post.unlike : t().post.like}
        accessibilityState={{ selected: liked }}
        onPress={() => {
          tapFeedback();
          toggleLike(item.id);
        }}
        style={styles.action}
        hitSlop={8}
      >
        <Icon name="heart" size={detail ? 24 : 20} filled={liked} color={liked ? 'danger' : 'textSecondary'} />
        <Text variant={detail ? 'bodyStrong' : 'small'} color="textSecondary">
          {baseLikes + (liked ? 1 : 0)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t().post.comments}
        onPress={openComments}
        style={styles.action}
        hitSlop={8}
      >
        <Icon name="comment" size={detail ? 24 : 20} color="textSecondary" />
        <Text variant={detail ? 'bodyStrong' : 'small'} color="textSecondary">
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
            showToast(t().post.addedToShelf(book.title));
          }}
          style={({ pressed }) => [styles.save, pressed && styles.pressed]}
          hitSlop={8}
        >
          <Icon
            name={owned ? 'check' : 'bookmark'}
            size={detail ? 22 : 18}
            color={owned ? 'accent' : 'textSecondary'}
            filled={false}
          />
          <Text variant={detail ? 'bodyStrong' : 'small'} color={owned ? 'accent' : 'textSecondary'}>
            {owned ? t().post.onShelf : t().post.addToShelf}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// A planner's intro page, open across the width of the post, and its name.
// Read from the planners as they are now, so a new intro page or name shows
// in a post written before it.
function PlannerBody({
  planner: posted,
  meta,
  onPress,
}: {
  planner: Planner;
  meta: 'body' | 'small';
  onPress?: () => void;
}) {
  const planner = usePlanner(posted.id) ?? posted;
  const [width, setWidth] = useState(0);
  return (
    <>
      <View onLayout={(event) => setWidth(Math.floor(event.nativeEvent.layout.width))}>
        {width ? <PlannerSpread planner={planner} pageWidth={Math.floor(width / 2)} onPress={onPress} /> : null}
      </View>
      <Text variant={meta} color="textSecondary">
        {planner.year ? `${planner.title} · ${planner.year}` : planner.title}
      </Text>
    </>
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
                  style={[
                    styles.miniTitle,
                    { color: book.ink, fontSize: Math.min(11, run / (book.title.length * 0.6)) },
                  ]}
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
  postDetail: {
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  postBodyDetail: {
    gap: spacing.lg,
  },
  // The avatar's top lines up with the name, as in the feed.
  headRowDetail: {
    gap: spacing.md,
  },
  bookTitleBig: {
    fontSize: 21,
    lineHeight: 27,
  },
  textBig: {
    fontSize: 18,
    lineHeight: 28,
  },
  quoteBig: {
    fontSize: 22,
    lineHeight: 32,
  },
  actionsDetail: {
    gap: spacing.xl,
    paddingTop: spacing.xs,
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
  avatar: {
    alignSelf: 'flex-start',
  },
  underAvatar: {
    flex: 1,
  },
  name: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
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
  sealed: {
    gap: spacing.xs,
    padding: spacing.lg,
    borderRadius: radii.control,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  sealedPressed: {
    backgroundColor: colors.surfacePressed,
  },
  sealedLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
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
  // The book's name in the serif it has everywhere else, the page beside it.
  quoteBook: {
    flexShrink: 1,
    fontSize: 15,
    lineHeight: 20,
    opacity: 0.95,
  },
  quoteBookBig: {
    fontSize: 17,
    lineHeight: 22,
  },
  // In the feed, a size up from the app's small text, to read at a glance.
  nameFeed: {
    fontSize: 15,
    lineHeight: 20,
  },
  actionFeed: {
    fontSize: 15,
    lineHeight: 21,
  },
  bookLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  bookLineTitle: {
    fontSize: 15,
    lineHeight: 20,
  },
  textFeed: {
    fontSize: 17,
    lineHeight: 25,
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
