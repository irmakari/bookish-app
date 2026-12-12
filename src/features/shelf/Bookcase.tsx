import {
  memo,
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { Dimensions, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/ui';
import { type Book, type BookStatus } from '@/data/books';
import { useLibrary } from '@/features/library/libraryStore';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { slideFeedback, tapFeedback } from '@/lib/haptics';
import { colors, radii, shade, themed } from '@/theme';

import { BOARDS, boardInner } from './boards';
import { BookSpine } from './BookSpine';
import { Decor, hangs } from './decor';
import { FairyLights } from './FairyLights';
import { explainCandle, ShelfCandle } from './ShelfCandle';
import {
  itemGap,
  itemPairs,
  itemWidth,
  PAINTING_WIDTH,
  place,
  type Placement,
  rearranged,
  type ShelfEntry,
  type ShelfItem,
  shelfItems,
  spineHeight,
  STACK_WIDTH,
} from './layout';
import { arrivalIndex } from './shelfStore';
import { t } from '@/i18n';

const SHELF_HEIGHT = 138;
// The front of a shelf board, and the strip of its top seen behind the books.
const BOARD = 14;
const LEDGE = 6;
// The uprights at each side, the cornice over them and the plinth under.
const FRAME = 10;
const CROWN = 14;
const FOOT = 10;
// Room at each end of a shelf, inside the frame.
const INSET = 10;
// The compartment things stand in, with headroom for the lights, and one
// whole shelf with its board.
const STAND = SHELF_HEIGHT + 16;
const ROW = STAND + BOARD;
// How far up a painting stands when it is on top of another: a painting's
// height and a little air.
const RISE = 61;
// The case is as tall as the boards in use, one to three. A drag opens one
// more empty board under the last, if there is room for one.
function caseHeight(boards: number) {
  'worklet';
  return CROWN + FOOT + boards * ROW;
}

// Books stepping aside for the one in hand, and that one settling into place.
const SHIFT = { mass: 0.5, damping: 16, stiffness: 240 };
const SETTLE = { mass: 0.6, damping: 15, stiffness: 220 };
const LIFT = { mass: 0.4, damping: 12, stiffness: 260 };
const LEAN = { mass: 0.3, damping: 10, stiffness: 120 };
// Something just put on the shelf from the tray, growing into its place.
const ARRIVE = { mass: 0.5, damping: 9, stiffness: 180 };

type Place = { x: number; row: number; lift: number };
// Everything on the shelves in order, as widths and the shelf each thing is
// on: all a drag needs to refill them.
type Order = { ids: string[]; widths: number[]; gaps: number[]; shelves: number[]; pairs: number[]; inner: number };
// Where the thing in hand would go: before which of the others, on which
// shelf, and for a painting whether on top of the painting before it.
type Slot = { to: number; shelf: number; lift: number };
// A drag in progress: the shelves without the thing in hand, and what is in
// hand. Everything stays on the shelf it was on when the drag began.
// `open` is how many boards the case shows while it is in hand, `before`
// how many it showed until then. `spare` is the lowest shelf it may go to:
// the last board, or for a book the box under the case (shelf `open`).
type Plan = Order & {
  id: string;
  from: Slot;
  width: number;
  gap: number;
  pair: number;
  xs: number[];
  rows: number[];
  lifts: number[];
  spare: number;
  open: number;
  before: number;
  boxable: boolean;
};

// What the shelf and the things on it share while one is being moved. It all
// lives on the UI thread, so a drag never waits for React.
type Shelf = {
  places: SharedValue<Record<string, Place>>;
  order: SharedValue<Order>;
  plan: SharedValue<Plan | null>;
  slot: SharedValue<Slot>;
  // How many boards the case shows, and its height in boards, which follows
  // that number a moment later.
  boards: SharedValue<number>;
  rows: SharedValue<number>;
};

// The case grows or closes up to `count` boards.
function showBoards(shelf: Shelf, count: number) {
  'worklet';
  const boards = Math.max(1, Math.min(count, BOARDS));
  shelf.boards.set(boards);
  shelf.rows.set(withTiming(boards, { duration: 220 }));
}

// The order with the thing in hand put back at `slot`.
function inserted(plan: Plan, slot: Slot): Order {
  'worklet';
  const ids = plan.ids.slice();
  const widths = plan.widths.slice();
  const gaps = plan.gaps.slice();
  const shelves = plan.shelves.slice();
  const pairs = plan.pairs.slice();
  pairs.splice(slot.to, 0, slot.lift === 1 ? 2 : plan.pair);
  ids.splice(slot.to, 0, plan.id);
  widths.splice(slot.to, 0, plan.width);
  gaps.splice(slot.to, 0, plan.gap);
  shelves.splice(slot.to, 0, slot.shelf);
  return { ids, widths, gaps, shelves, pairs, inner: plan.inner };
}

// The place among the others that would stand the thing in hand nearest to
// where it is being held. Between two things it can go on either one's
// shelf, or on an empty shelf between them, and after the last it can start
// an empty board, or for a book go into the box under the case. Putting it
// after a neighbour never moves that neighbour, so each landing spot is
// known without refilling the shelves.
function nearestSlot(plan: Plan, x: number, y: number): Slot {
  'worklet';
  const count = plan.ids.length;
  let best: Slot = { to: 0, shelf: 0, lift: 0 };
  let bestScore = Infinity;
  for (let k = 0; k <= count; k++) {
    // Never between a painting and the one standing on it.
    if (k < count && plan.lifts[k] === 1) continue;
    const first = k > 0 ? plan.rows[k - 1] : 0;
    const last = k < count ? plan.rows[k] : plan.spare;
    for (let shelf = first; shelf <= last; shelf++) {
      let landX = 0;
      let landRow = shelf;
      if (k > 0 && shelf === first) {
        landX = plan.xs[k - 1] + plan.widths[k - 1] + plan.gap;
        if (landX + plan.width > plan.inner) {
          landX = 0;
          landRow += 1;
        }
        // No room at the end of the last board: it does not drop off it.
        if (landRow >= plan.open) continue;
        // A painting held over another, with nothing on it yet, can go on top.
        if (plan.pair === 1 && plan.pairs[k - 1] >= 1 && plan.lifts[k - 1] === 0) {
          const over = Math.abs(plan.xs[k - 1] - x) + Math.abs(shelf * ROW - RISE - y) * 3;
          if (over < bestScore) {
            bestScore = over;
            best = { to: k, shelf, lift: 1 };
          }
        }
      }
      // The box takes a book wherever along the case it is let go.
      const score = (landRow >= plan.open ? 0 : Math.abs(landX - x)) + Math.abs(landRow * ROW - y) * 3;
      if (score < bestScore) {
        bestScore = score;
        best = { to: k, shelf, lift: 0 };
      }
    }
  }
  return best;
}

function stand(shelf: Shelf, order: Order, placed: Placement) {
  'worklet';
  const places: Record<string, Place> = {};
  for (let i = 0; i < order.ids.length; i++) {
    places[order.ids[i]] = { x: placed.xs[i], row: placed.rows[i], lift: placed.lifts[i] };
  }
  shelf.places.set(places);
}

// Refills the shelves with the thing in hand at `slot`; everything else
// springs to its new place by itself.
function arrange(shelf: Shelf, plan: Plan, slot: Slot) {
  'worklet';
  const order = inserted(plan, slot);
  const placed = place(order.widths, order.gaps, order.shelves, order.pairs, order.inner);
  stand(shelf, order, placed);
}

// Leaves the thing in hand at `slot` for good. Everything now belongs to the
// shelf it ended up on, and a shelf left empty closes up. Whatever a move
// pushed past the last board goes into the box once it is written down.
// Returns those
// shelves, and which paintings stand on another, in order, to be written
// down.
function settle(shelf: Shelf, plan: Plan, slot: Slot): { shelves: number[]; lifts: number[] } {
  'worklet';
  const order = inserted(plan, slot);
  const loose = place(order.widths, order.gaps, order.shelves, order.pairs, order.inner);
  const shelves: number[] = [];
  let at = -1;
  for (let i = 0; i < loose.rows.length; i++) {
    if (i === 0 || loose.rows[i] !== loose.rows[i - 1]) at += 1;
    shelves.push(at);
  }
  // A painting is on top of another only where it really ended up so.
  const pairs = order.pairs.map((pair, i) => (pair === 0 ? 0 : loose.lifts[i] === 1 ? 2 : 1));
  const kept = { ...order, shelves, pairs };
  const placed = place(kept.widths, kept.gaps, kept.shelves, kept.pairs, kept.inner);
  stand(shelf, kept, placed);
  shelf.order.set(kept);
  showBoards(shelf, placed.count);
  return { shelves, lifts: placed.lifts };
}

type BookcaseProps = {
  entries: ShelfEntry[];
  // Books outside the filter stay on the shelf, faded, so the shelf keeps
  // its shape whatever is picked.
  filter?: BookStatus | null;
  // Fairy lights along the top of each shelf, and lit candles.
  lit: boolean;
  // Someone else's shelf: their books, without the reader's dust and ribbons.
  borrowed?: boolean;
  // Whose shelf this is, when it is someone else's; books open with it.
  owner?: string;
  // Books carrying post-its, by book id, with their colours.
  notes?: Record<string, string[]>;
  onBookPress?: (book: Book) => void;
  // Rearranging: hold anything and drag it to a new place, on any shelf.
  // Gets the arrangement as the drag left it.
  editing?: boolean;
  onArrange?: (entries: ShelfEntry[]) => void;
  onRemove?: (index: number) => void;
  // A book (or a stack's books) let go over the box under the case.
  onBox?: (bookIds: string[]) => void;
  // The page's scroll view: it waits while a hold might turn into a drag.
  scrollRef?: RefObject<unknown>;
  // On the reader's own shelf, candles are the reading candle.
  candle?: { streak: number; litToday: boolean };
};

export function Bookcase(props: BookcaseProps) {
  const [width, setWidth] = useState(0);
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? <SteadyShelves {...props} width={width} /> : <View style={[styles.frame, styles.waiting]} />}
    </View>
  );
}

// The shelf draws every spine, candle and decoration, so it is drawn again
// only when something it shows changed: props compared by value (the screen
// builds `entries`, `notes` and `candle` afresh each time), and the library,
// which it reads itself below (the books' covers, ribbons and status).
type ShelvesProps = BookcaseProps & { width: number };
const sameValue = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
function sameShelves(before: ShelvesProps, after: ShelvesProps) {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)] as (keyof ShelvesProps)[]);
  for (const key of keys) {
    const a = before[key];
    const b = after[key];
    if (key === 'entries' || key === 'notes' || key === 'candle') {
      if (!sameValue(a, b)) return false;
    } else if (a !== b) return false;
  }
  return true;
}
const SteadyShelves = memo(function SteadyShelves(props: ShelvesProps) {
  // Subscribed here so a change to any book redraws the shelf.
  useLibrary();
  return <Shelves {...props} />;
}, sameShelves);

function Shelves({
  entries,
  filter = null,
  lit,
  borrowed = false,
  owner,
  notes = {},
  onBookPress,
  editing = false,
  onArrange,
  onRemove,
  onBox,
  scrollRef,
  candle,
  width,
}: BookcaseProps & { width: number }) {
  // As wide as on a 375 point phone, whatever this one is (see boards.ts).
  const inner = boardInner(width - FRAME * 2 - INSET * 2);
  // The reader's own shelf can always be rearranged by holding a book;
  // edit mode adds removing decorations.
  const movable = !borrowed && !!onArrange;
  const matches = (book: Book) => !filter || book.status === filter;

  // Only what stands on the three boards. More can be in an arrangement
  // saved before there were three, or by an older app; it is in the box,
  // and goes from the arrangement with its next change.
  const all = shelfItems(entries);
  const allPlaced = place(all.map(itemWidth), all.map(itemGap), all.map((item) => item.shelf), all.map(itemPairs), inner);
  const items = all.filter((_, position) => allPlaced.rows[position] < BOARDS);
  const { ids, move } = useStableIds(items);
  const widths = items.map(itemWidth);
  const gaps = items.map(itemGap);
  const shelves = items.map((item) => item.shelf);
  const pairs = items.map(itemPairs);
  const placed = place(widths, gaps, shelves, pairs, inner);

  const places = useSharedValue<Record<string, Place>>({});
  const order = useSharedValue<Order>({ ids: [], widths: [], gaps: [], shelves: [], pairs: [], inner: 0 });
  const plan = useSharedValue<Plan | null>(null);
  const slot = useSharedValue<Slot>({ to: 0, shelf: 0, lift: 0 });
  const boards = useSharedValue(Math.min(placed.count, BOARDS));
  const rows = useSharedValue(Math.min(placed.count, BOARDS));
  const shelf = useMemo<Shelf>(
    () => ({ places, order, plan, slot, boards, rows }),
    [places, order, plan, slot, boards, rows],
  );

  // Hands the arrangement to the UI thread whenever it changes. After a drag
  // this repeats what the drag already left there, so nothing moves twice.
  const laid = { ids, widths, gaps, shelves, pairs, inner, placed };
  const signature = `${inner}|${ids.map((id, index) => `${id}:${widths[index]}:${shelves[index]}:${pairs[index]}`).join(',')}`;
  const latest = useRef({ entries, items, ids, laid });
  useLayoutEffect(() => {
    latest.current = { entries, items, ids, laid };
  });
  useLayoutEffect(() => {
    const now = latest.current.laid;
    const next: Record<string, Place> = {};
    now.ids.forEach((id, index) => {
      next[id] = { x: now.placed.xs[index], row: now.placed.rows[index], lift: now.placed.lifts[index] };
    });
    order.set({ ids: now.ids, widths: now.widths, gaps: now.gaps, shelves: now.shelves, pairs: now.pairs, inner: now.inner });
    places.set(next);
    showBoards(shelf, now.placed.count);
  }, [signature, order, places, shelf]);

  // The page scrolls to show something the tray just put on a board out of
  // sight, below the screen's edge.
  const arrived = arrivalIndex();
  const arrivedAt = arrived === null ? -1 : items.findIndex((item) => item.index === arrived);
  const arrivedRow = arrivedAt < 0 ? -1 : placed.rows[arrivedAt];
  const caseRef = useRef<View>(null);
  useEffect(() => {
    if (arrivedRow < 0) return;
    // Once the case has grown to take it.
    const timer = setTimeout(() => reveal(caseRef.current, scrollRef, CROWN + arrivedRow * ROW, ROW), 260);
    return () => clearTimeout(timer);
  }, [arrived, arrivedRow, scrollRef]);

  // The drag has already put everything where it belongs; this only writes
  // the new order down.
  const drop = useCallback(
    (id: string, to: number, onShelves: number[], lifts: number[]) => {
      const now = latest.current;
      const at = now.ids.indexOf(id);
      if (at < 0) return;
      const moved = [...now.items];
      const [item] = moved.splice(at, 1);
      moved.splice(to, 0, item);
      move(at, to);
      onArrange?.(
        rearranged(
          now.entries,
          moved.map((each) => each.index),
          onShelves,
          lifts,
        ),
      );
    },
    [move, onArrange],
  );

  // A book or a stack let go over the box: its books leave the shelf.
  const box = useCallback(
    (id: string) => {
      const now = latest.current;
      const item = now.items[now.ids.indexOf(id)];
      if (!item) return;
      if (item.kind === 'book') onBox?.([item.book.id]);
      else if (item.kind === 'stack') onBox?.(item.books.map((book) => book.id));
    },
    [onBox],
  );

  const tall = useAnimatedStyle(() => ({ height: caseHeight(rows.value) }));

  return (
    <Animated.View ref={caseRef} style={[styles.case, tall]}>
      <View style={[styles.frame, StyleSheet.absoluteFill]}>
        <Upright side="left" />
        <Upright side="right" />
        {Array.from({ length: BOARDS }, (_, index) => (
          <View key={index}>
            <View style={styles.back}>
              <Back width={width - FRAME * 2} lit={lit} />
              <FairyLights width={width - FRAME * 2} seed={index} lit={lit} />
            </View>
            <Board width={width - FRAME * 2} />
          </View>
        ))}
        <Rail width={width} place="crown" />
        <Rail width={width} place="foot" />
        {/* A dashed line round the case says it can be rearranged. */}
        {editing ? <View style={styles.frameEditing} pointerEvents="none" /> : null}
      </View>
      {/* Everything on the shelves stands in one layer over the case, each
          thing placed by itself, so it can slide anywhere without being cut
          off or redrawn. */}
      <View style={styles.layer} pointerEvents="box-none">
        {items.map((item, position) => {
          const id = ids[position];
          const hung = item.kind === 'decor' && hangs(item.decor);
          const content = (
            <Item
              item={item}
              matches={matches}
              lit={lit}
              borrowed={borrowed}
              owner={owner}
              notes={notes}
              onBookPress={onBookPress}
              inert={editing}
              candle={candle}
            />
          );
          return movable ? (
            <Draggable
              key={id}
              id={id}
              index={item.index}
              width={widths[position]}
              x={placed.xs[position]}
              row={placed.rows[position]}
              lift={placed.lifts[position]}
              shelf={shelf}
              hung={hung}
              editing={editing}
              onDrop={drop}
              onBox={box}
              boxable={!!onBox && (item.kind === 'book' || item.kind === 'stack')}
              scrollRef={scrollRef}
              removable={editing && (item.kind === 'decor' || item.kind === 'painting')}
              arriving={item.index === arrived}
              // Not while arranging: a tap on its remove button reaches the
              // candle too, and the streak would pop up as it goes.
              onTap={
                !editing && item.kind === 'decor' && item.decor === 'candle' && candle
                  ? () => explainCandle(candle.streak, candle.litToday)
                  : undefined
              }
              onRemove={onRemove}
            >
              {content}
            </Draggable>
          ) : (
            <View
              key={id}
              style={[
                styles.slot,
                hung && styles.slotHung,
                {
                  width: widths[position],
                  left: placed.xs[position],
                  top: placed.rows[position] * ROW - placed.lifts[position] * RISE,
                },
              ]}
            >
              {content}
            </View>
          );
        })}
      </View>
    </Animated.View>
  );
}

type Scroller = {
  scrollTo: (to: { y: number; animated: boolean }) => void;
  getInnerViewRef: () => unknown;
};

// Scrolls the page so the shelf `top` points down the case is in the middle
// of the screen, unless it is already in sight between the header and the
// tab bar.
function reveal(node: View | null, scrollRef: RefObject<unknown> | undefined, top: number, height: number) {
  const scroller = scrollRef?.current as Partial<Scroller> | null | undefined;
  if (!node || typeof scroller?.scrollTo !== 'function' || typeof scroller.getInnerViewRef !== 'function') return;
  const { scrollTo, getInnerViewRef } = scroller as Scroller;
  const screen = Dimensions.get('window').height;
  node.measureInWindow((_x, y) => {
    if (y + top >= 80 && y + top + height <= screen - 110) return;
    node.measureLayout(getInnerViewRef.call(scroller) as View, (_left, inPage) => {
      scrollTo.call(scroller, { y: Math.max(0, inPage + top + height / 2 - screen / 2), animated: true });
    });
  });
}

function itemKey(item: ShelfItem): string {
  if (item.kind === 'book') return item.book.id;
  if (item.kind === 'stack') return item.books.map((book) => book.id).join('+');
  if (item.kind === 'painting') return `painting:${item.painting.id}`;
  return item.decor;
}

type Named = { key: string; id: string };

// The ids of what stands on one shelf, in order. Kept outside React state so
// that a move and the arrangement it changes are drawn in the same pass.
function createNames() {
  let list: Named[] = [];
  const listeners = new Set<() => void>();
  return {
    get: () => list,
    set(next: Named[]) {
      list = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

// Keeps the ids of what is still here, in the order it was, and names what
// is new.
function rename(known: Named[], keys: string[]): Named[] {
  const spare = new Map<string, string[]>();
  for (const entry of known) spare.set(entry.key, [...(spare.get(entry.key) ?? []), entry.id]);
  const taken = new Set(known.map((entry) => entry.id));
  return keys.map((key) => {
    let id = spare.get(key)?.shift();
    for (let n = 0; !id; n++) if (!taken.has(`${key}#${n}`)) id = `${key}#${n}`;
    taken.add(id);
    return { key, id };
  });
}

// Each thing keeps one id for as long as it stands on the shelf, wherever it
// is moved to, so moving it never rebuilds it. Two of the same decoration
// are told apart by which was there first.
function useStableIds(items: ShelfItem[]) {
  const [names] = useState(createNames);
  const known = useSyncExternalStore(names.subscribe, names.get);
  const keys = items.map(itemKey);
  // The arrangement changed from elsewhere, not by a move made here.
  const stale = known.length !== keys.length || known.some((entry, index) => entry.key !== keys[index]);
  const current = stale ? rename(known, keys) : known;
  useLayoutEffect(() => {
    if (stale) names.set(current);
  });
  // Follows a move the reader just made, along with the arrangement itself.
  const move = useCallback(
    (from: number, to: number) => {
      const next = [...names.get()];
      const [entry] = next.splice(from, 1);
      next.splice(to, 0, entry);
      names.set(next);
    },
    [names],
  );
  return { ids: current.map((entry) => entry.id), move };
}

type ItemProps = {
  item: ShelfItem;
  matches: (book: Book) => boolean;
  lit: boolean;
  borrowed: boolean;
  owner?: string;
  notes: Record<string, string[]>;
  onBookPress?: (book: Book) => void;
  inert: boolean;
  candle?: { streak: number; litToday: boolean };
};

function Item({ item, matches, lit, borrowed, owner, notes, onBookPress, inert, candle }: ItemProps) {
  if (item.kind === 'book') {
    return (
      <BookSpine
        book={item.book}
        height={spineHeight(item.book, SHELF_HEIGHT)}
        dimmed={!matches(item.book)}
        borrowed={borrowed}
        owner={owner}
        notes={notes[item.book.id]}
        onPress={onBookPress}
        inert={inert}
      />
    );
  }
  if (item.kind === 'stack') return <Stack books={item.books} matches={matches} />;
  if (item.kind === 'painting') {
    // Finished, so every piece is set; any count of days past its colours does.
    return <PaintingCanvas painting={item.painting} days={31} painted={31} width={PAINTING_WIDTH} small label={item.painting.title} />;
  }
  if (item.kind === 'decor' && item.decor === 'candle' && candle) {
    return <ShelfCandle streak={candle.streak} litToday={candle.litToday} />;
  }
  return <Decor kind={item.decor} lit={lit} />;
}

type DraggableProps = {
  id: string;
  // Its place in the arrangement, for removing it.
  index: number;
  width: number;
  // Where it stands when nothing is being moved.
  x: number;
  row: number;
  // 1 when it stands on top of the thing before it.
  lift: number;
  shelf: Shelf;
  // Hangs from the board above instead of standing on the shelf.
  hung: boolean;
  // A quick tap on the thing, which the drag gesture would otherwise swallow.
  onTap?: () => void;
  editing: boolean;
  scrollRef?: RefObject<unknown>;
  children: ReactNode;
  onDrop: (id: string, to: number, shelves: number[], lifts: number[]) => void;
  // A book can be let go over the box under the case, off the shelf.
  boxable: boolean;
  onBox: (id: string) => void;
  removable: boolean;
  onRemove?: (index: number) => void;
  // Just put on the shelf from the tray: it grows into place, so the eye
  // finds where it landed. Only read when it first appears.
  arriving?: boolean;
};

// Hold, then drag: the thing lifts off the shelf and follows the finger,
// the others step aside to show where it would land, and on letting go it
// settles there.
function Draggable({
  id,
  index,
  width,
  x,
  row,
  lift: lifted,
  shelf,
  hung,
  onTap,
  editing,
  scrollRef,
  children,
  onDrop,
  boxable,
  onBox,
  removable,
  onRemove,
  arriving = false,
}: DraggableProps) {
  // Where it stands, and where it is headed.
  const restX = useSharedValue(x);
  const restY = useSharedValue(row * ROW - lifted * RISE);
  const goalX = useSharedValue(x);
  const goalRow = useSharedValue(row);
  const goalLift = useSharedValue(lifted);
  // How far the finger has carried it from there.
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const lift = useSharedValue(0);
  const lean = useSharedValue(0);
  const held = useSharedValue(false);
  // Stays over the others until it has settled back among them.
  const above = useSharedValue(false);
  const downX = useSharedValue(0);
  const downY = useSharedValue(0);
  const grow = useSharedValue(arriving ? 0.3 : 1);
  // 1 while it goes into the box, until the shelf lets it go.
  const gone = useSharedValue(0);
  useEffect(() => {
    if (grow.value < 1) grow.set(withSpring(1, ARRIVE));
  }, [grow]);

  // Steps to wherever the shelf now has it, unless it is the one in hand.
  useAnimatedReaction(
    () => shelf.places.value[id],
    (next) => {
      if (!next || held.value) return;
      if (next.x === goalX.value && next.row === goalRow.value && next.lift === goalLift.value) return;
      goalX.set(next.x);
      goalRow.set(next.row);
      goalLift.set(next.lift);
      restX.set(withSpring(next.x, SHIFT));
      restY.set(withSpring(next.row * ROW - next.lift * RISE, SHIFT));
    },
  );

  // Nothing here touches React while the finger is down. The page scroll
  // waits for the drag, which gives up at once if the finger moves before the
  // hold has fired, so swiping still scrolls.
  const gesture = useMemo(() => {
    const hold = Gesture.LongPress()
      .minDuration(220)
      .maxDistance(10)
      .shouldCancelWhenOutside(false)
      .onStart(() => {
        // One thing in hand at a time.
        if (shelf.plan.value) return;
        const all = shelf.order.value;
        const standing = shelf.places.value;
        const at = all.ids.indexOf(id);
        const own = standing[id];
        if (at < 0 || !own) return;
        // Everything else stays on the shelf it stands on now, so taking one
        // book away never pulls the next shelf's books up after it.
        const others: Order = { ids: [], widths: [], gaps: [], shelves: [], pairs: [], inner: all.inner };
        for (let i = 0; i < all.ids.length; i++) {
          if (i === at) continue;
          const row = standing[all.ids[i]]?.row ?? 0;
          others.ids.push(all.ids[i]);
          others.widths.push(all.widths[i]);
          others.gaps.push(all.gaps[i]);
          // Paintings stay as they stand; one that stood on the painting
          // in hand comes down to the shelf.
          const up = standing[all.ids[i]]?.lift === 1 && !(i === at + 1 && own.lift === 0);
          others.pairs.push(all.pairs[i] === 0 ? 0 : up ? 2 : 1);
          others.shelves.push(row);
        }
        const rest = place(others.widths, others.gaps, others.shelves, others.pairs, others.inner);
        const from = { to: at, shelf: own.row, lift: own.lift };
        // An empty board opens under the last, to start a new one on.
        const before = shelf.boards.value;
        const open = Math.min(before + 1, BOARDS);
        shelf.plan.set({
          ...others,
          id,
          from,
          width: all.widths[at],
          gap: all.gaps[at],
          pair: all.pairs[at] === 0 ? 0 : 1,
          xs: rest.xs,
          rows: rest.rows,
          lifts: rest.lifts,
          spare: boxable ? open : open - 1,
          open,
          before,
          boxable,
        });
        shelf.slot.set(from);
        showBoards(shelf, open);
        cancelAnimation(restX);
        cancelAnimation(restY);
        held.set(true);
        above.set(true);
        lift.set(withSpring(1, LIFT));
        scheduleOnRN(tapFeedback);
      });
    let drag = Gesture.Pan()
      .manualActivation(true)
      .shouldCancelWhenOutside(false)
      .onTouchesDown((event) => {
        const touch = event.allTouches[0];
        if (!touch) return;
        downX.set(touch.absoluteX);
        downY.set(touch.absoluteY);
      })
      .onTouchesMove((event, manager) => {
        if (held.value) {
          manager.activate();
          return;
        }
        const touch = event.allTouches[0];
        if (!touch) return;
        const moved = Math.abs(touch.absoluteX - downX.value) + Math.abs(touch.absoluteY - downY.value);
        if (moved > 10) manager.fail();
      })
      .onUpdate((event) => {
        if (!held.value) return;
        dragX.set(event.translationX);
        dragY.set(event.translationY);
        // Swings a little behind the hand, more the faster it goes.
        lean.set(withSpring(Math.max(-7, Math.min(7, event.velocityX / 180)), LEAN));
        const current = shelf.plan.value;
        if (!current) return;
        const to = nearestSlot(current, restX.value + dragX.value, restY.value + dragY.value);
        const was = shelf.slot.value;
        if (to.to === was.to && to.shelf === was.shelf && to.lift === was.lift) return;
        shelf.slot.set(to);
        arrange(shelf, current, to);
        scheduleOnRN(slideFeedback);
      })
      .onFinalize(() => {
        if (!held.value) return;
        held.set(false);
        const current = shelf.plan.value;
        const to = shelf.slot.value;
        const boxed = !!current && current.boxable && to.shelf >= current.open;
        const moved =
          !!current &&
          !boxed &&
          (to.to !== current.from.to || to.shelf !== current.from.shelf || to.lift !== current.from.lift);
        // The shelves close up round where it was left, or go back as they
        // were; when it went into the box, they close up once it has gone.
        const settled = current && moved ? settle(shelf, current, to) : null;
        if (current && !moved) {
          const back = shelf.order.value;
          stand(shelf, back, place(back.widths, back.gaps, back.shelves, back.pairs, back.inner));
          showBoards(shelf, current.before);
        }
        // Into the box: it fades where it was let go. Should it still be on
        // the shelf a moment later, it shows again in its place.
        if (boxed) gone.set(withSequence(withTiming(1, { duration: 140 }), withDelay(1200, withTiming(0, { duration: 0 }))));
        // From wherever the finger left it, into the place kept open for it.
        const home = shelf.places.value[id];
        restX.set(restX.value + dragX.value);
        restY.set(restY.value + dragY.value);
        dragX.set(0);
        dragY.set(0);
        if (home) {
          goalX.set(home.x);
          goalRow.set(home.row);
          goalLift.set(home.lift);
          restX.set(withSpring(home.x, SETTLE));
          restY.set(
            withSpring(home.row * ROW - home.lift * RISE, SETTLE, () => {
              if (!held.value) above.set(false);
            }),
          );
        } else {
          above.set(false);
        }
        lift.set(withSpring(0, SETTLE));
        lean.set(withSpring(0, SETTLE));
        shelf.plan.set(null);
        if (!current) return;
        scheduleOnRN(tapFeedback);
        if (boxed) scheduleOnRN(onBox, id);
        else if (settled) scheduleOnRN(onDrop, id, to.to, settled.shelves, settled.lifts);
      });
    if (scrollRef) drag = drag.blocksExternalGesture(scrollRef as never);
    if (!onTap) return Gesture.Simultaneous(hold, drag);
    const tap = Gesture.Tap()
      .maxDuration(250)
      .onEnd((_, success) => {
        if (success) scheduleOnRN(onTap);
      });
    return Gesture.Simultaneous(tap, hold, drag);
  }, [id, shelf, onTap, onDrop, onBox, boxable, scrollRef, restX, restY, goalX, goalRow, goalLift, dragX, dragY, lift, lean, held, above, downX, downY, gone]);

  // Only transforms change while it moves, so each frame stays cheap.
  const standing = useAnimatedStyle(() => ({
    transform: [{ translateX: restX.value + dragX.value }, { translateY: restY.value + dragY.value }],
  }));
  // Pushed past the last board while something else is moved, it is on
  // its way into the box, and fades.
  const raised = useAnimatedStyle(() => ({
    zIndex: above.value ? 30 : 0,
    opacity: gone.value > 0 ? 1 - gone.value : withTiming(!held.value && goalRow.value >= BOARDS ? 0 : 1, { duration: 160 }),
  }));
  const inHand = useAnimatedStyle(() => ({
    transform: [
      { translateY: lift.value * -8 },
      { scale: (1 + lift.value * 0.07) * grow.value },
      { rotate: `${lean.value - lift.value * 2}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.slot, hung && styles.slotHung, { width }, standing, raised]} pointerEvents="box-none">
      <GestureDetector gesture={gesture}>
        <Animated.View style={inHand}>
          {children}
          {removable && onRemove ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t().common.remove}
              onPress={() => onRemove(index)}
              hitSlop={8}
              style={styles.remove}
            >
              <Icon name="close" size={12} color="textOnAccent" strokeWidth={2.5} />
            </Pressable>
          ) : null}
          {editing ? <View style={styles.handle} pointerEvents="none" /> : null}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

// Books lying flat, one on another, slightly out of line.
function Stack({ books, matches }: { books: Book[]; matches: (book: Book) => boolean }) {
  return (
    <View style={{ width: STACK_WIDTH }}>
      {[...books].reverse().map((book, index) => {
        const thickness = Math.round(Math.min(22, Math.max(12, 9 + book.pages / 40)));
        return (
          <View
            key={book.id}
            style={[
              styles.lying,
              {
                height: thickness,
                width: STACK_WIDTH - (index % 2 === 0 ? 4 : 0),
                marginLeft: index % 2 === 0 ? 4 : 0,
                backgroundColor: book.spine,
                borderColor: shade(book.spine, -0.25),
                opacity: matches(book) ? 1 : 0.22,
              },
            ]}
          >
            <View style={[styles.lyingLabel, { backgroundColor: book.ink }]} />
          </View>
        );
      })}
    </View>
  );
}

// Ids for one drawing's gradients, unlike any other drawing's on the page.
function useGradients() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (name: string) => ({ id: `${name}${id}`, fill: `url(#${name}${id})` });
}

// The back of a compartment: painted boards, darkest under the shelf above
// and beside the uprights, warmed from the top when the lights are on. At
// its foot, the strip of shelf seen between the books and the back.
function Back({ width, lit }: { width: number; lit: boolean }) {
  const gradient = useGradients();
  const wall = gradient('wall');
  const sides = gradient('sides');
  const under = gradient('under');
  const warm = gradient('warm');
  const ledge = gradient('ledge');
  const boards = Math.max(3, Math.round(width / 54));

  return (
    <Svg style={StyleSheet.absoluteFill} width={width} height={STAND}>
      <Defs>
        <LinearGradient id={wall.id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.caseBackDeep} stopOpacity={1} />
          <Stop offset="0.45" stopColor={colors.caseBack} stopOpacity={1} />
          <Stop offset="1" stopColor={shade(colors.caseBack, 0.06)} stopOpacity={1} />
        </LinearGradient>
        <LinearGradient id={sides.id} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.42} />
          <Stop offset="0.07" stopColor="#000000" stopOpacity={0} />
          <Stop offset="0.93" stopColor="#000000" stopOpacity={0} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0.42} />
        </LinearGradient>
        <LinearGradient id={under.id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000000" stopOpacity={0.5} />
          <Stop offset="1" stopColor="#000000" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={warm.id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.bulb} stopOpacity={0.05} />
          <Stop offset="0.18" stopColor={colors.bulb} stopOpacity={0.17} />
          <Stop offset="1" stopColor={colors.bulb} stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id={ledge.id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={shade(colors.caseShelf, -0.38)} stopOpacity={1} />
          <Stop offset="1" stopColor={shade(colors.caseShelf, 0.04)} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={STAND} fill={wall.fill} />
      {Array.from({ length: boards - 1 }, (_, index) => {
        const x = Math.round(((index + 1) * width) / boards);
        return (
          <Path
            key={index}
            d={`M${x} 0 V${STAND} M${x + 1} 0 V${STAND}`}
            stroke={colors.caseBackDeep}
            strokeWidth={1}
            opacity={0.5}
          />
        );
      })}
      {lit ? <Rect x={0} y={0} width={width} height={STAND * 0.8} fill={warm.fill} /> : null}
      <Rect x={0} y={0} width={width} height={20} fill={under.fill} />
      <Rect x={0} y={STAND - LEDGE} width={width} height={LEDGE} fill={ledge.fill} />
      <Rect x={0} y={0} width={width} height={STAND} fill={sides.fill} />
    </Svg>
  );
}

// A long grain line across a board, rising and falling a little.
function grain(width: number, y: number, lift: number): string {
  const third = width / 3;
  return `M0 ${y} C ${third * 0.5} ${y + lift}, ${third} ${y - lift}, ${third * 1.5} ${y} S ${third * 2.5} ${y + lift}, ${width} ${y}`;
}

// The board each row of books stands on, seen from the front: light along
// its top edge, darker towards the bottom.
function Board({ width }: { width: number }) {
  const face = useGradients()('face');
  return (
    <Svg width={width} height={BOARD}>
      <Defs>
        <LinearGradient id={face.id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={shade(colors.caseShelf, 0.12)} stopOpacity={1} />
          <Stop offset="0.5" stopColor={colors.caseShelf} stopOpacity={1} />
          <Stop offset="1" stopColor={shade(colors.caseShelf, -0.24)} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={BOARD} fill={face.fill} />
      <Path d={grain(width, 5.5, 1.4)} stroke={colors.caseFrameDark} strokeWidth={0.7} fill="none" opacity={0.4} />
      <Path d={grain(width, 9.5, -1.1)} stroke={colors.caseFrameDark} strokeWidth={0.6} fill="none" opacity={0.3} />
      <Rect x={0} y={0} width={width} height={1.5} fill={colors.caseFrameLight} />
      <Rect x={0} y={BOARD - 1.5} width={width} height={1.5} fill="#000000" opacity={0.3} />
    </Svg>
  );
}

// One of the two uprights, running the height of the case: rounded a little,
// with the grain running down it.
function Upright({ side }: { side: 'left' | 'right' }) {
  const round = useGradients()('upright');
  return (
    <View style={[styles.upright, side === 'left' ? styles.uprightLeft : styles.uprightRight]}>
      <Svg width={FRAME} height="100%" preserveAspectRatio="none" viewBox={`0 0 ${FRAME} 100`}>
        <Defs>
          <LinearGradient id={round.id} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={colors.caseFrameLight} stopOpacity={1} />
            <Stop offset="0.4" stopColor={colors.caseFrame} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.caseFrameDark} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={FRAME} height={100} fill={round.fill} />
        <Path d="M3.2 0 C 4 30, 2.6 60, 3.4 100" stroke={colors.caseFrameDark} strokeWidth={0.5} fill="none" opacity={0.45} />
        <Path d="M6.4 0 C 5.8 40, 7 70, 6.2 100" stroke={colors.caseFrameDark} strokeWidth={0.5} fill="none" opacity={0.35} />
      </Svg>
    </View>
  );
}

// The cornice over the case, or the plinth under it.
function Rail({ width, place: where }: { width: number; place: 'crown' | 'foot' }) {
  const face = useGradients()(where);
  const height = where === 'crown' ? CROWN : FOOT;
  return (
    <Svg style={where === 'crown' ? styles.crown : styles.foot} width={width} height={height}>
      <Defs>
        <LinearGradient id={face.id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={where === 'crown' ? colors.caseFrameLight : colors.caseFrame} stopOpacity={1} />
          <Stop offset="1" stopColor={where === 'crown' ? colors.caseFrame : colors.caseFrameDark} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} fill={face.fill} />
      <Path d={grain(width, height * 0.5, 1.2)} stroke={colors.caseFrameDark} strokeWidth={0.6} fill="none" opacity={0.35} />
      {where === 'crown' ? (
        <>
          <Rect x={0} y={0} width={width} height={1.5} fill="#FFFFFF" opacity={0.16} />
          <Rect x={0} y={CROWN - 3} width={width} height={1} fill={colors.caseFrameLight} opacity={0.8} />
          <Rect x={0} y={CROWN - 2} width={width} height={2} fill={colors.caseFrameDark} />
        </>
      ) : (
        <Rect x={0} y={0} width={width} height={1.5} fill={colors.caseFrameLight} opacity={0.7} />
      )}
    </Svg>
  );
}

const styles = themed(() => ({
  case: {
    zIndex: 1,
  },
  waiting: {
    height: caseHeight(1),
  },
  frame: {
    paddingTop: CROWN,
    paddingHorizontal: FRAME,
    paddingBottom: FOOT,
    borderRadius: radii.control,
    backgroundColor: colors.caseFrame,
    overflow: 'hidden',
    // The case's own shadow on the page, kept soft: the app is mostly flat.
    shadowColor: colors.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
  },
  upright: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: FRAME,
  },
  uprightLeft: {
    left: 0,
  },
  uprightRight: {
    right: 0,
  },
  crown: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  foot: {
    position: 'absolute',
    left: 0,
    bottom: 0,
  },
  frameEditing: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: radii.control,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.accent,
  },
  layer: {
    position: 'absolute',
    top: CROWN,
    left: FRAME + INSET,
    right: FRAME + INSET,
  },
  // One thing's footing: as tall as the compartment, the thing at its foot.
  slot: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: STAND,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
  },
  slotHung: {
    justifyContent: 'flex-start',
  },
  remove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  // A soft outline on everything that can be moved.
  handle: {
    position: 'absolute',
    top: -2,
    left: -2,
    right: -2,
    bottom: -2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  back: {
    height: STAND,
    overflow: 'hidden',
  },
  lying: {
    borderRadius: 1.5,
    borderWidth: 0.5,
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  lyingLabel: {
    height: 2,
    width: '55%',
    alignSelf: 'center',
    opacity: 0.8,
    borderRadius: 1,
  },
}));
