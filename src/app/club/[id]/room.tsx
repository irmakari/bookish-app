import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, type AppStateStatus, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect } from 'react-native-svg';

import { Avatar as Photo, Button, Icon, type IconName, Sheet, showToast, Text, useAfterSheet } from '@/components/ui';
import { bookById } from '@/data/books';
import { readingCandle } from '@/data/readingLog';
import type { ReadingMood } from '@/data/readingMoods';
import { type Avatar, avatarFor, useSavedAvatar } from '@/features/avatar/avatar';
import { SEATS, SEATS_BY_NEARNESS, seatFits } from '@/features/club/cafeScene';
import { CafeRoom, type RoomReader } from '@/features/club/CafeRoom';
import { clubById, clubPerson, pageOf, useClubs } from '@/features/club/clubStore';
import {
  ASK_AFTER,
  enterRoom,
  type EnterResult,
  leaveRoom,
  moveSeat,
  pauseReading,
  refreshRoom,
  roomNow,
  secondsRead,
  stillReading,
  useMySitting,
  useRoom,
  useRoomState,
} from '@/features/club/roomStore';
import { FinishSheet } from '@/features/library/editors';
import { EndForm } from '@/features/library/EndForm';
import { completeRoomReading, setPage, setStatus } from '@/features/library/libraryStore';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { spacing } from '@/theme';
import { t } from '@/i18n';

// The club's reading room: the book café with the club's readers at its
// tables. Who sits where comes from the server, live (see roomStore), so
// every member sees the same room.
//
// Someone reading a book is not looking at their phone, so the room is made
// to be left alone: the sitting is counted from the moment of sitting down,
// not by a running clock, so it carries on with the phone locked or the app
// closed; a quiet moment after sitting, the café gives way to a dark, still
// reading screen; and coming back after a while, a short note says how long
// it has been and who came and went. Two hours after the last sign of the
// reader, the phone asks whether they are still reading.

const BACKDROP = '#1A120C';
const INK = '#F4EBDD';
const INK_SOFT = 'rgba(244, 235, 221, 0.72)';
const GLASS = 'rgba(20, 14, 10, 0.72)';
const GLASS_PRESSED = 'rgba(20, 14, 10, 0.9)';
const BRASS = '#C9A15A';
const GREEN = '#7AB070';
const DARK = '#2A1D12';
// The top bar, and the buttons along the bottom.
const BAR = 44;
// The soft ink on the person card's paper.
const PAPER_SOFT = '#7A6656';
const ACTION = 52;
// The bottom's height: the buttons and the hint over them.
const FOOTER = ACTION + spacing.md + 16;

// With nobody touching the screen for this long, the reading screen comes.
const QUIET_BEFORE_READING_MODE = 12_000;
// Away from the app for at least this long, the reader gets a note on return.
const AWAY_WORTH_A_NOTE = 30_000;

// "42 dk", "1 sa 5 dk": a length of time without seconds, so the reading
// screen changes once a minute at most.
function readable(seconds: number) {
  return t().room.time(Math.floor(seconds / 60));
}

// "Ada", "Ada ve Can", "Ada, Can ve 2 kişi".
function names(list: string[]) {
  if (list.length === 1) return list[0];
  if (list.length === 2) return t().room.two(list[0], list[1]);
  return t().room.many(list[0], list[1], list.length - 2);
}

type Reader = RoomReader & { minutes: number; page: number };
type WelcomeBack = { came: string[]; left: string[] };
// The room's sheets, shown one at a time.
type RoomSheet = 'welcome' | 'still' | 'ended' | 'finishing';

export default function ClubRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const state = useClubs();
  const club = clubById(id, state);
  const book = club?.current ? bookById(club.current.bookId) : undefined;

  const sittings = useRoom(id);
  const roomState = useRoomState();
  const mine = useMySitting();
  const session = mine?.clubId === id ? mine : null;

  const [now, setNow] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>(null);
  const [evening, setEvening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState(() => {
    const heart = SEATS_BY_NEARNESS[0];
    return { x: heart.x, y: heart.y - 50, key: 0 };
  });

  // The dark reading screen, and when the screen was last touched.
  const [dimmed, setDimmed] = useState(false);
  const [touchedAt, setTouchedAt] = useState(0);
  const [welcome, setWelcome] = useState<WelcomeBack | null>(null);
  // Just got up with time written: where the reader got to in the book.
  const [ended, setEnded] = useState<{ id: string; minutes: number; startPage: number } | null>(null);
  const [mood, setMood] = useState<ReadingMood | null>(null);
  const [finishing, setFinishing] = useState(false);
  // A screen opened from a sheet waits until the sheet has gone: iOS shows
  // one modal at a time.
  const { after: afterSheet, run: runAfterSheet } = useAfterSheet();

  // The clock is only a reading of "now": on the reading screen it is read a
  // few times a minute instead of every second.
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => setNow(Date.now()), dimmed ? 15_000 : 1000);
    return () => clearInterval(timer);
  }, [session, dimmed]);

  // Two hours since the reader last said so: ask, here too.
  const asking = !!session && now - session.confirmedAt >= ASK_AFTER;
  const reading = !!session && !session.pausedAt;
  useEffect(() => {
    if (!reading || dimmed || welcome || openId || asking) return;
    const timer = setTimeout(() => setDimmed(true), QUIET_BEFORE_READING_MODE);
    return () => clearTimeout(timer);
  }, [reading, dimmed, welcome, openId, asking, touchedAt]);

  const wake = () => {
    setDimmed(false);
    setTouchedAt(Date.now());
    setNow(Date.now());
  };

  const myId = state.userId ?? 'me';
  // Readers make their avatar on the way in the first time (see the club
  // page); until then, or if they skipped it, they sit as a made-up woman,
  // who fits every seat. The same for others who have not made one.
  const savedAvatar = useSavedAvatar();
  const avatarOf = (userId: string): Avatar =>
    (userId === myId ? savedAvatar : roomState.avatars[userId]) ?? avatarFor(userId, 'woman');
  const myAvatar = avatarOf(myId);
  const nameOf = (userId: string) => clubPerson(userId, state).name.split(' ')[0];

  // Back from somewhere else with a sitting going: say what happened
  // meanwhile. The sitting itself needs nothing: it is counted from its start.
  const away = useRef<{ since: number; readers: Set<string> } | null>(null);
  const onAppState = useEffectEvent(async (next: AppStateStatus) => {
    if (next === 'background') {
      away.current = { since: Date.now(), readers: new Set(sittings.map((s) => s.userId)) };
      return;
    }
    if (next !== 'active' || !away.current || !id) return;
    const { since, readers: before } = away.current;
    away.current = null;
    setNow(Date.now());
    if (!reading || Date.now() - since < AWAY_WORTH_A_NOTE) return;
    await refreshRoom(id);
    const after = new Set(roomNow(id).map((s) => s.userId));
    setDimmed(false);
    setWelcome({
      came: [...after].filter((userId) => !before.has(userId) && userId !== myId).map(nameOf),
      left: [...before].filter((userId) => !after.has(userId) && userId !== myId).map(nameOf),
    });
  });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', onAppState);
    return () => subscription.remove();
  }, []);

  const fitsMe = (seatId: string) => {
    const seat = SEATS.find((candidate) => candidate.id === seatId);
    return !!seat && seatFits(seat, myAvatar.body);
  };

  // Everyone in the room at their own seat. A reader whose seat no longer
  // suits their avatar (a man now, on a bar stool), or a seat this version
  // does not know, is shown at the nearest seat that suits them.
  const used = new Set<string>();
  const readers: Reader[] = [];
  const placed = [...sittings].sort((a, b) => (a.userId === myId ? -1 : b.userId === myId ? 1 : a.startedAt - b.startedAt));
  for (const sitting of placed) {
    const avatar = avatarOf(sitting.userId);
    const own = SEATS.find((seat) => seat.id === sitting.seat);
    const seat =
      own && !used.has(own.id) && seatFits(own, avatar.body)
        ? own
        : [...SEATS]
            .filter((candidate) => !used.has(candidate.id) && seatFits(candidate, avatar.body))
            .sort((a, b) =>
              own
                ? Math.hypot(a.x - own.x, a.y - own.y) - Math.hypot(b.x - own.x, b.y - own.y)
                : SEATS_BY_NEARNESS.indexOf(a) - SEATS_BY_NEARNESS.indexOf(b),
            )[0];
    if (!seat) continue;
    used.add(seat.id);
    const mineHere = sitting.userId === myId;
    const person = clubPerson(sitting.userId, state);
    readers.push({
      id: sitting.userId,
      seatId: seat.id,
      avatar,
      name: mineHere ? t().common.you : person.name,
      avatarUri: person.avatarUri,
      status: sitting.pausedAt ? 'break' : 'reading',
      mine: mineHere,
      minutes: Math.floor(secondsRead(sitting, now) / 60),
      page: book ? pageOf(sitting.userId, book.id, state) : 0,
    });
  }
  const mySeatId = readers.find((reader) => reader.mine)?.seatId;

  const elapsed = session ? secondsRead(session, now) : 0;
  const taken = new Set(readers.map((reader) => reader.seatId));

  const open = readers.find((reader) => reader.id === openId);

  // One sheet at a time, as iOS allows. The one wanted most is shown once
  // the last has fully gone: "still reading?" closes as the seat empties,
  // before the minutes come back to ask for the page; the welcome can come
  // while it is up; a finished book's sheet follows the page sheet.
  const wanted: RoomSheet | null = welcome
    ? 'welcome'
    : asking
      ? 'still'
      : ended
        ? 'ended'
        : finishing
          ? 'finishing'
          : null;
  const [up, setUp] = useState<RoomSheet | null>(null);
  if (wanted && !up) setUp(wanted);
  const shown = (sheet: RoomSheet) => wanted === sheet && up === sheet;
  const sheetGone = () => {
    setUp(null);
    runAfterSheet();
  };
  const clock = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;

  const lookAt = (seatId: string) => {
    const seat = SEATS.find((candidate) => candidate.id === seatId);
    if (seat) setFocus((current) => ({ x: seat.x, y: seat.y - 50, key: current.key + 1 }));
  };

  const freeSeatFor = (except: Set<string>) =>
    SEATS_BY_NEARNESS.find((candidate) => !taken.has(candidate.id) && !except.has(candidate.id) && fitsMe(candidate.id));

  // Sits down, or moves when already sitting. A chair someone took a moment
  // earlier: the next free one, a few times at most.
  const sit = (seatId: string) => {
    if (!id || busy) return;
    tapFeedback();
    setBusy(true);
    lookAt(seatId);
    const attempt = async (seat: string, tried: Set<string>): Promise<EnterResult> => {
      tried.add(seat);
      const result = session ? await moveSeat(seat) : await enterRoom(id, seat, book?.id ?? null);
      const next = result === 'taken' && tried.size < 3 ? freeSeatFor(tried) : undefined;
      if (!next) return result;
      lookAt(next.id);
      return attempt(next.id, tried);
    };
    attempt(seatId, new Set()).then((result) => {
      setBusy(false);
      // Sitting down counts as a touch: the reading screen comes a moment later.
      setDimmed(false);
      setTouchedAt((at) => at + 1);
      if (result === 'taken') showToast(t().room.noSeat);
      else if (result === 'failed') showToast(t().room.sitFailed);
    });
  };

  const finish = async () => {
    tapFeedback();
    setDimmed(false);
    const sitting = session;
    const startPage = book?.page ?? 0;
    const minutes = await leaveRoom();
    if (minutes === null) showToast(t().room.leaveFailed);
    // Time was written for the book: ask where the reader got to.
    else if (minutes >= 1 && sitting?.bookId && book) {
      setMood(null);
      setEnded({ id: sitting.id, minutes, startPage });
    } else showToast(minutes ? t().room.readMinutes(minutes) : t().room.stoodUp);
  };

  const savePage = (pageValue: number) => {
    if (!ended || !book) return;
    const pages = Math.max(0, pageValue - ended.startPage);
    completeRoomReading(ended.id, { pages, mood: mood ?? undefined });
    // The bookmark moves even for a club book not yet on the reader's shelf.
    if (book.status !== 'reading' && book.status !== 'read') setStatus(book.id, 'reading');
    setPage(book.id, pageValue, { log: false });
    successFeedback();
    setEnded(null);
    if (pageValue >= book.pages) setFinishing(true);
    else showToast(pages ? t().room.readPages(ended.minutes, pages) : t().room.readMinutes(ended.minutes));
  };

  const togglePause = () => {
    tapFeedback();
    setNow(Date.now());
    pauseReading(!session?.pausedAt);
  };

  const company = readers.filter((reader) => !reader.mine);
  const companyLine =
    company.length === 0
      ? t().room.alone
      : company.length === 1
        ? t().room.withOne(company[0].name.split(' ')[0])
        : t().room.withMany(company[0].name.split(' ')[0], company.length - 1);

  return (
    <View style={styles.root} onTouchStart={reading && !dimmed ? () => setTouchedAt(Date.now()) : undefined}>
      <StatusBar style="light" hidden={dimmed} />
      <CafeRoom
        readers={readers}
        evening={evening}
        focus={focus}
        insets={{ top: insets.top + spacing.sm + BAR, bottom: insets.bottom + spacing.lg + FOOTER }}
        onPressReader={(readerId) => {
          tapFeedback();
          setOpenId((current) => (current === readerId ? null : readerId));
        }}
        onPressNothing={() => setOpenId(null)}
        card={
          open
            ? {
                readerId: open.id,
                content: (
                  <PersonCard
                    reader={open}
                    bookTitle={book?.title}
                    avatarLabel={savedAvatar ? t().room.editAvatar : t().room.makeAvatar}
                    onAvatar={() => {
                      setOpenId(null);
                      router.push('/avatar');
                    }}
                  />
                ),
              }
            : undefined
        }
        onPressSeat={(seatId) => {
          if (taken.has(seatId)) return;
          if (fitsMe(seatId)) sit(seatId);
          else showToast(t().room.stoolsOnly);
        }}
      />

      <View pointerEvents="box-none" style={[styles.bar, { top: insets.top + spacing.sm }, dimmed && styles.away]}>
        <Control icon="chevronLeft" label={t().room.leaveRoom} onPress={() => goBack(`/club/${id}`)} />
        <View style={styles.title}>
          {session ? (
            <>
              <View style={[styles.liveDot, session.pausedAt ? styles.pausedDot : null]} />
              <Text variant="subheading" style={[styles.ink, styles.clock]}>
                {clock}
              </Text>
              <Text variant="small" numberOfLines={1} style={[styles.inkSoft, styles.grow]}>
                {session.pausedAt ? t().room.onBreak : (book?.title ?? t().room.reading)}
              </Text>
            </>
          ) : (
            <View style={styles.titleText}>
              <Text variant="label" numberOfLines={1} style={styles.ink}>
                {club?.name ?? t().club.room}
              </Text>
              <Text variant="caption" numberOfLines={1} style={styles.inkSoft}>
                {readers.length ? t().room.readersIn(readers.length) : t().room.empty}
              </Text>
            </View>
          )}
        </View>
        <Control
          icon={evening ? 'sun' : 'moon'}
          label={evening ? t().room.toDay : t().room.toEvening}
          onPress={() => {
            tapFeedback();
            setEvening(!evening);
          }}
        />
      </View>

      <View pointerEvents="box-none" style={[styles.footer, { bottom: insets.bottom + spacing.lg }, dimmed && styles.away]}>
        {session ? null : (
          <Text variant="caption" align="center" style={styles.inkSoft}>
            {readers.length ? t().room.orTapSeat : t().room.sitFirst}
          </Text>
        )}
        <View style={styles.actions}>
          {/* Finds the reader's own chair, so only once they sit. */}
          {mySeatId ? (
            <Control
              icon="locate"
              size={ACTION}
              label={t().room.findMe}
              onPress={() => {
                tapFeedback();
                lookAt(mySeatId);
              }}
            />
          ) : null}
          {session ? (
            <>
              <Pressable
                accessibilityRole="button"
                onPress={togglePause}
                style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
              >
                {session.pausedAt ? (
                  <View style={styles.playIcon} />
                ) : (
                  <View style={styles.pauseIcon}>
                    <View style={styles.pauseBar} />
                    <View style={styles.pauseBar} />
                  </View>
                )}
                <Text variant="bodyStrong" style={styles.dark}>
                  {session.pausedAt ? t().room.resume : t().room.pause}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={finish}
                style={({ pressed }) => [styles.secondary, pressed && styles.controlPressed]}
              >
                <Text variant="bodyStrong" style={styles.ink}>
                  {t().room.finish}
                </Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                const seat = freeSeatFor(new Set());
                if (seat) sit(seat.id);
                else showToast(t().room.noSeat);
              }}
              style={({ pressed }) => [styles.primary, (pressed || busy) && styles.pressed]}
            >
              <Icon name="book" size={18} tint="#2A1D12" />
              <Text variant="bodyStrong" style={styles.dark}>
                {t().room.sitAndRead}
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* The reading screen: the café stays where it is, dimmed to a warm
          dusk, with nothing moving and nothing to look at but the time. Dark
          enough to spend little, not so dark that the room is gone. */}
      {reading && dimmed ? (
        <Animated.View entering={FadeIn.duration(900)} exiting={FadeOut.duration(250)} style={styles.readingMode}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t().room.backToCafe}
            onPress={wake}
            style={styles.readingBody}
          >
            <Icon name="lamp" size={28} tint={BRASS} filled />
            <Text variant="display" style={styles.readingClock}>
              {elapsed < 60 ? t().room.started : readable(elapsed)}
            </Text>
            {book ? (
              <Text variant="bookTitleSmall" align="center" numberOfLines={2} style={styles.readingSoft}>
                {book.title}
              </Text>
            ) : null}
            <Text variant="small" align="center" style={styles.readingFaint}>
              {companyLine}
            </Text>
            <Text variant="caption" align="center" style={[styles.readingFaint, styles.readingHint]}>
              {t().room.tapToCafe}
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}

      <Sheet visible={shown('welcome')} onClose={() => setWelcome(null)} onHidden={sheetGone} title={t().room.welcomeBack}>
        {welcome ? (
          <View style={styles.card}>
            <Text>
              {t().room.yourTime(readable(elapsed))}
              {book ? ` · ${book.title}` : ''}
            </Text>
            {welcome.came.length || welcome.left.length ? (
              <Text color="textSecondary">
                {t().room.whileAway(welcome.came.length ? names(welcome.came) : '', welcome.left.length ? names(welcome.left) : '')}
              </Text>
            ) : null}
            <View style={styles.welcomeActions}>
              <Button label={t().room.keepReading} onPress={() => setWelcome(null)} />
              {book ? (
                <Button
                  variant="secondary"
                  label={t().room.enterPage}
                  onPress={() => {
                    afterSheet(() => router.push({ pathname: '/book/[id]', params: { id: book.id, closed: '1' } }));
                    setWelcome(null);
                  }}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={shown('still')} onClose={() => stillReading()} onHidden={sheetGone} title={t().room.stillTitle}>
        <View style={styles.card}>
          <Text color="textSecondary">
            {t().room.stillBody(readable(elapsed))}
          </Text>
          <View style={styles.welcomeActions}>
            <Button
              label={t().room.stillYes}
              onPress={() => {
                setTouchedAt(Date.now());
                stillReading();
              }}
            />
            <Button variant="secondary" label={t().room.finish} onPress={finish} />
          </View>
        </View>
      </Sheet>

      <Sheet
        visible={shown('ended')}
        onClose={() => setEnded(null)}
        onHidden={sheetGone}
        title={t().progress.whereTitle}
        subtitle={ended ? t().room.readMinutes(ended.minutes) : undefined}
      >
        {ended && book ? (
          <EndForm book={book} startPage={ended.startPage} mood={mood} onMood={setMood} onSave={savePage} />
        ) : null}
      </Sheet>

      {book ? (
        <FinishSheet book={book} visible={shown('finishing')} onClose={() => setFinishing(false)} onHidden={sheetGone} />
      ) : null}
    </View>
  );
}

// Who a reader is, on the small card beside them: their picture and name,
// the club's book and their page in it, how long they have been reading;
// for the reader themselves their streak too, and their avatar to change.
function PersonCard({
  reader,
  bookTitle,
  avatarLabel,
  onAvatar,
}: {
  reader: Reader;
  bookTitle?: string;
  avatarLabel: string;
  onAvatar: () => void;
}) {
  // The reader's own reading candle, as on their shelf: how many days in a
  // row, next to their name. Other readers' candles are theirs to show.
  const candle = reader.mine ? readingCandle() : null;
  const status =
    reader.status === 'break'
      ? t().room.shortBreak
      : reader.mine
        ? reader.minutes
          ? t().room.youFor(reader.minutes)
          : t().room.justSat
        : t().room.theyFor(reader.minutes);
  return (
    <>
      <View style={styles.personHead}>
        <Photo uri={reader.avatarUri} name={reader.name} size={34} />
        <View style={styles.personName}>
          <View style={styles.personNameRow}>
            <Text variant="label" numberOfLines={1} style={[styles.paperInk, styles.shrink]}>
              {reader.name}
            </Text>
            {candle && candle.streak > 0 ? (
              <View accessible accessibilityLabel={t().candle.label(candle.streak)} style={styles.candlePill}>
                <Text variant="caption" style={styles.candleCount}>
                  {candle.streak}
                </Text>
                <TinyCandle lit={candle.litToday} />
              </View>
            ) : null}
          </View>
          <View style={styles.personStatus}>
            <View style={[styles.statusDot, reader.status === 'break' && styles.statusDotBreak]} />
            <Text variant="caption" numberOfLines={1} style={styles.paperSoft}>
              {status}
            </Text>
          </View>
        </View>
      </View>
      {bookTitle ? (
        <View style={styles.personLine}>
          <Icon name="book" size={13} tint={PAPER_SOFT} />
          <Text variant="caption" numberOfLines={1} style={[styles.paperInk, styles.grow]}>
            {bookTitle}
            {reader.page ? <Text variant="caption" style={styles.paperSoft}>{` · ${t().common.page(reader.page)}`}</Text> : null}
          </Text>
        </View>
      ) : null}
      {reader.mine ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAvatar}
          style={({ pressed }) => [styles.personButton, pressed && styles.personButtonPressed]}
        >
          <Text variant="caption" style={styles.paperInk}>
            {avatarLabel}
          </Text>
        </Pressable>
      ) : null}
    </>
  );
}

// The shelf's reading candle in small: burning once today has had reading,
// a cold wick until then.
function TinyCandle({ lit }: { lit: boolean }) {
  return (
    <Svg width={10} height={16} viewBox="0 0 10 16">
      {lit ? (
        <>
          <Path d="M5 0.5 C 7 3, 7 5, 5 6.3 C 3 5, 3 3, 5 0.5Z" fill="#F4B544" />
          <Path d="M5 3 C 5.8 4, 5.8 5, 5 5.7 C 4.2 5, 4.2 4, 5 3Z" fill="#FFF1C9" />
        </>
      ) : null}
      <Path d="M5 6.3 V7.6" stroke="#3A2A20" strokeWidth={0.9} />
      <Rect x={2.2} y={7.6} width={5.6} height={6.4} rx={1} fill="#F1E6D2" stroke="#D9C7A6" strokeWidth={0.6} />
      <Rect x={0.8} y={13.6} width={8.4} height={2.2} rx={1} fill="#B08A4E" />
    </Svg>
  );
}

function Control({
  icon,
  label,
  size = BAR,
  onPress,
}: {
  icon: IconName;
  label: string;
  size?: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        { width: size, height: size, borderRadius: size / 2 },
        pressed && styles.controlPressed,
      ]}
    >
      <Icon name={icon} size={20} tint={INK} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BACKDROP,
  },
  bar: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    flex: 1,
    minHeight: BAR,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: BAR / 2,
    backgroundColor: GLASS,
  },
  titleText: {
    flex: 1,
    alignItems: 'center',
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: GREEN,
  },
  pausedDot: {
    backgroundColor: BRASS,
  },
  clock: {
    fontVariant: ['tabular-nums'],
  },
  grow: {
    flexShrink: 1,
  },
  control: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GLASS,
  },
  controlPressed: {
    backgroundColor: GLASS_PRESSED,
  },
  ink: {
    color: INK,
  },
  inkSoft: {
    color: INK_SOFT,
  },
  dark: {
    color: '#2A1D12',
  },
  footer: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    gap: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  // The one thing to do next: sit down, or take a break.
  primary: {
    flex: 1,
    minHeight: ACTION,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: 16,
    backgroundColor: BRASS,
  },
  secondary: {
    minHeight: ACTION,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(244, 235, 221, 0.28)',
    backgroundColor: GLASS,
  },
  pauseIcon: {
    flexDirection: 'row',
    gap: 3,
  },
  pauseBar: {
    width: 4,
    height: 14,
    borderRadius: 1,
    backgroundColor: DARK,
  },
  // A triangle, pointing right.
  playIcon: {
    width: 0,
    height: 0,
    borderTopWidth: 7,
    borderBottomWidth: 7,
    borderLeftWidth: 12,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: DARK,
  },
  pressed: {
    opacity: 0.8,
  },
  card: {
    gap: spacing.xs,
  },
  personHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  personName: {
    flex: 1,
    gap: 2,
  },
  personNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shrink: {
    flexShrink: 1,
  },
  // The candle beside the name, warm as its flame.
  candlePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingLeft: 7,
    paddingRight: 6,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: 'rgba(244, 181, 68, 0.2)',
  },
  candleCount: {
    color: '#8A5A12',
    fontWeight: '700',
  },
  personStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#7AB070',
  },
  statusDotBreak: {
    backgroundColor: '#C9A15A',
  },
  personLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  personButton: {
    alignItems: 'center',
    paddingVertical: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(58, 42, 32, 0.08)',
  },
  personButtonPressed: {
    backgroundColor: 'rgba(58, 42, 32, 0.16)',
  },
  // The card is paper whatever the app's theme: the ink is fixed too.
  paperInk: {
    color: '#3A2A20',
  },
  paperSoft: {
    color: PAPER_SOFT,
  },
  // On the reading screen the bars step aside: the time is said once, in the
  // middle, and a touch anywhere brings them back.
  away: {
    opacity: 0,
  },
  welcomeActions: {
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  readingMode: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(22, 14, 9, 0.8)',
  },
  readingBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  // The one thing on the screen, so bigger than a page title.
  readingClock: {
    marginTop: spacing.sm,
    fontSize: 56,
    lineHeight: 64,
    color: INK,
    fontVariant: ['tabular-nums'],
  },
  readingSoft: {
    color: 'rgba(244, 235, 221, 0.8)',
  },
  readingFaint: {
    color: 'rgba(244, 235, 221, 0.55)',
  },
  readingHint: {
    marginTop: spacing.xl,
  },
});
