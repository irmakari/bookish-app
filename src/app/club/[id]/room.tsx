import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { AppState, type AppStateStatus, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, type IconName, Sheet, showToast, Text } from '@/components/ui';
import { bookById } from '@/data/books';
import { avatarFor, type Body, DEFAULT_AVATAR, useSavedAvatar } from '@/features/avatar/avatar';
import { pickFor, SEATS, SEATS_BY_NEARNESS, seatFits } from '@/features/club/cafeScene';
import { CafeRoom, type RoomReader } from '@/features/club/CafeRoom';
import { clubById, clubPerson, pageOf, useClubs } from '@/features/club/clubStore';
import { tapFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { spacing } from '@/theme';

// The club's reading room, a prototype: the book café with the club's
// readers at its tables. Nothing here is saved or shared yet; who is in the
// room is made up from the members list, topped up with sample readers so
// the room never looks empty.
//
// Someone reading a book is not looking at their phone, so the room is made
// to be left alone: the session is counted from the moment of sitting down,
// not by a running clock, so it carries on with the phone locked; a quiet
// moment after sitting, the café gives way to a dark, still reading screen;
// and coming back after a while, a short note says how long it has been and
// who came and went.

const BACKDROP = '#1A120C';
const INK = '#F4EBDD';
const INK_SOFT = 'rgba(244, 235, 221, 0.72)';
const GLASS = 'rgba(20, 14, 10, 0.72)';
const GLASS_PRESSED = 'rgba(20, 14, 10, 0.9)';
const BRASS = '#C9A15A';
const GREEN = '#7AB070';
const BAR = 44;
// The bottom bar's height, the button and the hint under it.
const FOOTER = 80;

const SAMPLE_NAMES = ['Ada', 'Defne', 'Kerem', 'Lale', 'Mert', 'Su', 'Bora', 'Ece'];
// Sample readers who turn up while the reader is away, in place of others.
const LATER_NAMES = ['Zeynep', 'Can', 'Elif', 'Deniz'];
const NAME_POOL = [...SAMPLE_NAMES, ...LATER_NAMES];
// How many people the room shows at least, sample readers included.
const LIVELY = 10;
// With nobody touching the screen for this long, the reading screen comes.
const QUIET_BEFORE_READING_MODE = 12_000;
// Away from the app for at least this long, the reader gets a note on return.
const AWAY_WORTH_A_NOTE = 30_000;

// Which sample reader sits in a slot after so many comings and goings: each
// one replaces the reader in the next slot round.
function sampleName(slot: number, count: number, swaps: number) {
  const replaced = Math.max(0, Math.ceil((swaps - slot) / count));
  return NAME_POOL[(slot + count * replaced) % NAME_POOL.length];
}

// "42 dk", "1 sa 5 dk": a length of time without seconds, so the reading
// screen changes once a minute at most.
function readable(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} dk`;
  return `${Math.floor(minutes / 60)} sa ${minutes % 60} dk`;
}

type Reader = RoomReader & { minutes: number; page: number; sample: boolean };
type Session = { seatId: string; startedAt: number; pausedAt: number | null; pausedFor: number };
type WelcomeBack = { came?: string; left?: string };

export default function ClubRoomScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const state = useClubs();
  const club = clubById(id, state);
  const book = club?.current ? bookById(club.current.bookId) : undefined;

  const [session, setSession] = useState<Session | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [openId, setOpenId] = useState<string | null>(null);
  const [evening, setEvening] = useState(false);
  const [focus, setFocus] = useState(() => {
    const heart = SEATS_BY_NEARNESS[0];
    return { x: heart.x, y: heart.y - 50, key: 0 };
  });

  // The dark reading screen, and when the screen was last touched.
  const [dimmed, setDimmed] = useState(false);
  const [touchedAt, setTouchedAt] = useState(0);
  // How many sample readers have come and gone, and the note about the last.
  const [swaps, setSwaps] = useState(0);
  const [welcome, setWelcome] = useState<WelcomeBack | null>(null);

  // The clock is only a reading of "now": on the reading screen it is read a
  // few times a minute instead of every second.
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => setNow(Date.now()), dimmed ? 15_000 : 1000);
    return () => clearInterval(timer);
  }, [session, dimmed]);

  const reading = !!session && !session.pausedAt;
  useEffect(() => {
    if (!reading || dimmed || welcome || openId) return;
    const timer = setTimeout(() => setDimmed(true), QUIET_BEFORE_READING_MODE);
    return () => clearTimeout(timer);
  }, [reading, dimmed, welcome, openId, touchedAt]);

  const wake = () => {
    setDimmed(false);
    setTouchedAt(Date.now());
    setNow(Date.now());
  };

  const myId = state.userId ?? 'me';
  // The reader's own avatar, as made in the avatar editor.
  const savedAvatar = useSavedAvatar();
  const myAvatar = savedAvatar ?? DEFAULT_AVATAR;
  // Readers make their avatar on the way in the first time (see the club
  // page); until then, or if they skipped it, they sit as a default one.
  // Everyone but the reader, nearest seats first, topped up with samples.
  const others = (club?.members ?? []).filter((member) => member.userId !== state.userId);
  const sampleCount = Math.min(SAMPLE_NAMES.length, Math.max(0, LIVELY - others.length));
  const people = [
    ...others.map((member) => {
      const person = clubPerson(member.userId, state);
      return { id: member.userId, name: person.name, avatarUri: person.avatarUri, sample: false };
    }),
    ...Array.from({ length: sampleCount }, (_, slot) => {
      const name = sampleName(slot, sampleCount, swaps);
      return { id: `sample-${name}`, name, avatarUri: undefined, sample: true };
    }),
  ].slice(0, SEATS.length - 1);

  // Back from somewhere else with a session running: say what happened
  // meanwhile. The session itself needs nothing: it is counted from its start.
  const awaySince = useRef<number | null>(null);
  const onAppState = useEffectEvent((next: AppStateStatus) => {
    if (next === 'background') {
      awaySince.current = Date.now();
      return;
    }
    if (next !== 'active' || awaySince.current === null) return;
    const away = Date.now() - awaySince.current;
    awaySince.current = null;
    setNow(Date.now());
    if (!reading || away < AWAY_WORTH_A_NOTE) return;
    setDimmed(false);
    if (sampleCount) {
      const slot = swaps % sampleCount;
      setWelcome({ left: sampleName(slot, sampleCount, swaps), came: sampleName(slot, sampleCount, swaps + 1) });
      setSwaps(swaps + 1);
    } else {
      setWelcome({});
    }
  });
  useEffect(() => {
    const subscription = AppState.addEventListener('change', onAppState);
    return () => subscription.remove();
  }, []);
  // Women and men in turn, so the room is mixed. Prototype: nobody else has
  // made an avatar yet, so each gets steady made-up colours.
  const firstBody = pickFor(id ?? '', 2);
  const bodyOf = (index: number): Body => ((firstBody + index) % 2 === 0 ? 'woman' : 'man');
  const fitsMe = (seatId: string) => {
    const seat = SEATS.find((candidate) => candidate.id === seatId);
    return !!seat && seatFits(seat, myAvatar.body);
  };
  // Where the reader sits: their seat, unless they came back from the avatar
  // editor as someone not drawn for it (a man on a bar stool); then the
  // nearest seat that suits them, the session carrying on.
  const sessionSeat = SEATS.find((seat) => seat.id === session?.seatId);
  const mySeatId =
    sessionSeat && !seatFits(sessionSeat, myAvatar.body)
      ? [...SEATS]
          .filter((seat) => seatFits(seat, myAvatar.body))
          .sort(
            (a, b) =>
              Math.hypot(a.x - sessionSeat.x, a.y - sessionSeat.y) -
              Math.hypot(b.x - sessionSeat.x, b.y - sessionSeat.y),
          )[0]?.id
      : session?.seatId;
  // Each reader takes the nearest free seat they are drawn for.
  const used = new Set(mySeatId ? [mySeatId] : []);
  const readers: Reader[] = people.flatMap((person, index) => {
    const avatar = avatarFor(person.id, bodyOf(index));
    const seat = SEATS_BY_NEARNESS.find((candidate) => !used.has(candidate.id) && seatFits(candidate, avatar.body));
    if (!seat) return [];
    used.add(seat.id);
    return [
      {
        id: person.id,
        seatId: seat.id,
        avatar,
        name: person.name,
        avatarUri: person.avatarUri,
        status: person.sample && pickFor(`${person.id}-break`, 4) === 0 ? 'break' : 'reading',
        mine: false,
        sample: person.sample,
        minutes: 6 + pickFor(`${person.id}-minutes`, 48),
        page: book
          ? person.sample
            ? 1 + pickFor(`${person.id}-page`, Math.max(1, book.pages - 1))
            : pageOf(person.id, book.id, state)
          : 0,
      },
    ];
  });

  const elapsed = session
    ? Math.max(0, Math.floor(((session.pausedAt ?? now) - session.startedAt - session.pausedFor) / 1000))
    : 0;
  if (session && mySeatId) {
    const me = clubPerson(myId, state);
    readers.push({
      id: myId,
      seatId: mySeatId,
      avatar: myAvatar,
      name: 'Sen',
      avatarUri: me.avatarUri,
      status: session.pausedAt ? 'break' : 'reading',
      mine: true,
      sample: false,
      minutes: Math.floor(elapsed / 60),
      page: book ? pageOf(myId, book.id, state) : 0,
    });
  }

  const taken = new Set(readers.map((reader) => reader.seatId));

  const open = readers.find((reader) => reader.id === openId);
  const clock = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;

  const lookAt = (seatId: string) => {
    const seat = SEATS.find((candidate) => candidate.id === seatId);
    if (seat) setFocus((current) => ({ x: seat.x, y: seat.y - 50, key: current.key + 1 }));
  };

  const sit = (seatId: string) => {
    tapFeedback();
    const start = Date.now();
    setNow(start);
    setSession({ seatId, startedAt: start, pausedAt: null, pausedFor: 0 });
    lookAt(seatId);
  };

  const finish = () => {
    tapFeedback();
    const minutes = Math.floor(elapsed / 60);
    setSession(null);
    setDimmed(false);
    showToast(minutes ? `${minutes} dakika okudun · prototip, kaydedilmedi` : 'Kalktın · prototip, kaydedilmedi');
  };

  const togglePause = () => {
    tapFeedback();
    setSession((current) => {
      if (!current) return current;
      const at = Date.now();
      setNow(at);
      return current.pausedAt
        ? { ...current, pausedAt: null, pausedFor: current.pausedFor + (at - current.pausedAt) }
        : { ...current, pausedAt: at };
    });
  };

  const company = readers.filter((reader) => !reader.mine);
  const companyLine =
    company.length === 0
      ? 'Kafede tek başınasın'
      : company.length === 1
        ? `${company[0].name.split(' ')[0]} seninle okuyor`
        : `${company[0].name.split(' ')[0]} ve ${company.length - 1} kişi seninle okuyor`;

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
          setOpenId(readerId);
        }}
        onPressSeat={(seatId) => {
          if (session || taken.has(seatId)) return;
          if (fitsMe(seatId)) sit(seatId);
          else showToast('Taburelere şimdilik yalnız kadın avatarlar oturabiliyor');
        }}
      />

      <View pointerEvents="box-none" style={[styles.bar, { top: insets.top + spacing.sm }, dimmed && styles.away]}>
        <Control icon="chevronLeft" label="Odadan çık" onPress={() => goBack(`/club/${id}`)} />
        <View style={styles.title}>
          {session ? (
            <>
              <View style={[styles.liveDot, session.pausedAt ? styles.pausedDot : null]} />
              <Text variant="subheading" style={[styles.ink, styles.clock]}>
                {clock}
              </Text>
              <Text variant="small" numberOfLines={1} style={[styles.inkSoft, styles.grow]}>
                {session.pausedAt ? 'moladasın' : (book?.title ?? 'okuyorsun')}
              </Text>
            </>
          ) : (
            <View style={styles.titleText}>
              <Text variant="label" numberOfLines={1} style={styles.ink}>
                {club?.name ?? 'Okuma odası'}
              </Text>
              <Text variant="caption" numberOfLines={1} style={styles.inkSoft}>
                {readers.length} kişi okuyor
              </Text>
            </View>
          )}
        </View>
        <Control
          icon={evening ? 'sun' : 'moon'}
          label={evening ? 'Gündüze al' : 'Akşama al'}
          onPress={() => {
            tapFeedback();
            setEvening(!evening);
          }}
        />
      </View>

      <View
        pointerEvents="box-none"
        style={[styles.side, { bottom: insets.bottom + spacing.lg + 56 + spacing.md }, dimmed && styles.away]}
      >
        <Control
          icon="locate"
          label={session ? 'Beni bul' : 'Okuyanlara dön'}
          onPress={() => {
            tapFeedback();
            if (mySeatId) lookAt(mySeatId);
            else lookAt(SEATS_BY_NEARNESS[0].id);
          }}
        />
      </View>

      <View pointerEvents="box-none" style={[styles.footer, { bottom: insets.bottom + spacing.lg }, dimmed && styles.away]}>
        {session ? (
          <View style={styles.dock}>
            <Pressable
              accessibilityRole="button"
              onPress={finish}
              style={({ pressed }) => [styles.dockButton, pressed && styles.pressed]}
            >
              <View style={styles.stopIcon} />
              <Text variant="bodyStrong" style={styles.ink}>
                Bitir
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={togglePause}
              style={({ pressed }) => [styles.dockButton, styles.dockMain, pressed && styles.pressed]}
            >
              <Text variant="bodyStrong" style={styles.dark}>
                {session.pausedAt ? '▶  Devam' : '❚❚  Mola'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const seat = SEATS_BY_NEARNESS.find((candidate) => !taken.has(candidate.id) && fitsMe(candidate.id));
                if (seat) sit(seat.id);
              }}
              style={({ pressed }) => [styles.sit, pressed && styles.pressed]}
            >
              <Icon name="book" size={18} tint="#2A1D12" />
              <Text variant="bodyStrong" style={styles.dark}>
                Otur ve oku
              </Text>
            </Pressable>
            <Text variant="caption" style={[styles.inkSoft, styles.hint]}>
              ya da boş bir sandalyeye dokun
            </Text>
          </>
        )}
      </View>

      {/* The reading screen: the café stays where it is, dimmed to a warm
          dusk, with nothing moving and nothing to look at but the time. Dark
          enough to spend little, not so dark that the room is gone. */}
      {reading && dimmed ? (
        <Animated.View entering={FadeIn.duration(900)} exiting={FadeOut.duration(250)} style={styles.readingMode}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kafeye dön"
            onPress={wake}
            style={styles.readingBody}
          >
            <Icon name="lamp" size={28} tint={BRASS} filled />
            <Text variant="display" style={styles.readingClock}>
              {elapsed < 60 ? 'Başladın' : readable(elapsed)}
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
              Kafeye dönmek için dokun
            </Text>
          </Pressable>
        </Animated.View>
      ) : null}

      <Sheet visible={!!welcome} onClose={() => setWelcome(null)} title="Tekrar hoş geldin">
        {welcome ? (
          <View style={styles.card}>
            <Text>
              Okuma süren: {readable(elapsed)}
              {book ? ` · ${book.title}` : ''}
            </Text>
            {welcome.came && welcome.left ? (
              <>
                <Text color="textSecondary">
                  Sen okurken {welcome.came} geldi, {welcome.left} kalktı.
                </Text>
                <Text variant="caption" color="textMuted">
                  Prototip: gelen ve giden örnek okurlar.
                </Text>
              </>
            ) : null}
            <View style={styles.welcomeActions}>
              <Button label="Okumaya devam" onPress={() => setWelcome(null)} />
              {book ? (
                <Button
                  variant="secondary"
                  label="Sayfamı gir"
                  onPress={() => {
                    setWelcome(null);
                    router.push({ pathname: '/book/[id]', params: { id: book.id, closed: '1' } });
                  }}
                />
              ) : null}
            </View>
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={!!open} onClose={() => setOpenId(null)} title={open?.name}>
        {open ? (
          <View style={styles.card}>
            {book ? (
              <Text color="textSecondary">
                {book.title}
                {open.page ? ` · s. ${open.page}` : ''}
              </Text>
            ) : null}
            <Text color="textSecondary">
              {open.status === 'break'
                ? 'Kısa bir molada'
                : open.mine
                  ? open.minutes
                    ? `${open.minutes} dakikadır okuyorsun`
                    : 'Yeni oturdun'
                  : `${open.minutes} dakikadır okuyor`}
            </Text>
            {open.mine ? (
              <Button
                variant="secondary"
                label={savedAvatar ? 'Avatarını düzenle' : 'Avatarını oluştur'}
                style={styles.cardAction}
                onPress={() => {
                  setOpenId(null);
                  router.push('/avatar');
                }}
              />
            ) : null}
            {open.sample ? (
              <Text variant="caption" color="textMuted">
                Örnek okur: prototipte oda boş görünmesin diye burada.
              </Text>
            ) : null}
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

function Control({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={({ pressed }) => [styles.control, pressed && styles.controlPressed]}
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
  control: {
    width: BAR,
    height: BAR,
    borderRadius: BAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GLASS,
  },
  controlPressed: {
    backgroundColor: GLASS_PRESSED,
  },
  side: {
    position: 'absolute',
    right: spacing.screen,
    gap: spacing.sm,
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
  clock: {
    fontVariant: ['tabular-nums'],
  },
  grow: {
    flexShrink: 1,
  },
  footer: {
    position: 'absolute',
    left: spacing.screen,
    right: spacing.screen,
    alignItems: 'center',
    gap: spacing.xs,
  },
  sit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.xl,
    borderRadius: 26,
    backgroundColor: BRASS,
  },
  hint: {
    overflow: 'hidden',
    paddingHorizontal: spacing.md,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: GLASS,
  },
  dock: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.xs,
    borderRadius: 30,
    backgroundColor: GLASS,
  },
  dockButton: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: 26,
  },
  dockMain: {
    backgroundColor: INK,
  },
  stopIcon: {
    width: 14,
    height: 14,
    borderRadius: 3,
    backgroundColor: INK,
  },
  pressed: {
    opacity: 0.8,
  },
  card: {
    gap: spacing.xs,
  },
  cardAction: {
    marginTop: spacing.md,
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
