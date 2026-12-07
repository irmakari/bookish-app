import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { Button, EmptyState, IconButton, Screen, Sheet, showToast, Text, TopBar, useAfterSheet } from '@/components/ui';
import { bookById } from '@/data/books';
import { BookCover } from '@/features/book/BookCover';
import type { ReadingMood } from '@/data/readingMoods';
import { FinishSheet, PageSheet } from '@/features/library/editors';
import { EndForm } from '@/features/library/EndForm';
import { percentAt, usePercentMode } from '@/features/library/percentMode';
import { logSession, setPage, setStatus, today, useLibrary } from '@/features/library/libraryStore';
import { successFeedback, tapFeedback } from '@/lib/haptics';
import { colors, fonts, radii, spacing, themed } from '@/theme';
import { goBack, useConfirmLeave } from '@/lib/navigation';
import { t } from '@/i18n';

function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

// The time a session starts or resumes, read when the button is pressed.
const now = () => Date.now();

// A quiet reading timer. The candle burns while you read and goes out when
// you stop; nothing is lost if you miss a day.
export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  useLibrary();
  const book = bookById(id);
  // A full-screen modal does not get the safe area from its parent; read it.
  const insets = useSafeAreaInsets();

  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [ending, setEnding] = useState(false);
  const [finishing, setFinishing] = useState(false);
  // Moving the bookmark without a session, for a reader who only wants to
  // say where they got to.
  const [paging, setPaging] = useState(false);
  const [mood, setMood] = useState<ReadingMood | null>(null);
  const percent = usePercentMode(id ?? '', book?.pages ?? 0);
  // The finish sheet waits until the one asking for the page has gone.
  const { after, run } = useAfterSheet();
  const startedAt = useRef<number | null>(null);
  const banked = useRef(0);

  // Time already read is not thrown away by a stray swipe: leaving asks.
  const allowLeave = useConfirmLeave(elapsed > 0, {
    title: t().session.leaveTitle,
    message: t().session.leaveBody,
    confirmLabel: t().session.dontSave,
  });

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      if (startedAt.current) setElapsed(banked.current + Math.floor((Date.now() - startedAt.current) / 1000));
    }, 500);
    return () => clearInterval(timer);
  }, [running]);

  if (!book) {
    return (
      <Screen>
        <EmptyState title={t().session.notFound} action={{ label: t().session.goBack, onPress: () => goBack() }} />
      </Screen>
    );
  }

  const startPage = book.page ?? 0;

  const toggle = () => {
    tapFeedback();
    if (running) {
      banked.current = elapsed;
      startedAt.current = null;
      setRunning(false);
    } else {
      if (book.status !== 'reading') setStatus(book.id, 'reading');
      startedAt.current = now();
      setRunning(true);
    }
  };

  const stop = () => {
    if (running) {
      banked.current = elapsed;
      startedAt.current = null;
      setRunning(false);
    }
    setEnding(true);
  };

  const leave = () => goBack();

  const save = (pageValue: number) => {
    allowLeave();
    const pages = Math.max(0, pageValue - startPage);
    // Whole minutes, as the reading room counts them: a few seconds are not
    // a minute read, and a sitting with neither time nor pages writes no day.
    const minutes = Math.floor(elapsed / 60);
    if (pages || minutes) logSession({ date: today(), bookId: book.id, pages, minutes, mood: mood ?? undefined });
    setPage(book.id, pageValue, { log: false });
    successFeedback();
    if (pageValue >= book.pages) {
      after(() => setFinishing(true));
      setEnding(false);
      return;
    }
    setEnding(false);
    showToast(
      pages && minutes
        ? t().session.savedPages(minutes, pages)
        : pages
          ? t().session.savedOnlyPages(pages)
          : minutes
            ? t().session.savedMinutes(minutes)
            : pageValue !== startPage
              ? percent
                ? t().progress.ribbonAt(percentAt(pageValue, book.pages))
                : t().progress.ribbonPage(pageValue)
              : t().session.tooShort,
    );
    goBack();
  };

  return (
    <View style={styles.root}>
      <Screen
        contentStyle={[styles.content, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.lg }]}
        edges={[]}
      >
        <TopBar title={t().session.title} left={<IconButton plain icon="close" label={t().common.close} onPress={leave} />} />

        <View style={styles.center}>
          <Candle lit={running} />
          <Text style={styles.clock} accessibilityLabel={t().session.elapsed(clock(elapsed))}>
            {clock(elapsed)}
          </Text>
          <Text color="textSecondary">
            {running ? t().session.running : elapsed ? t().session.paused : t().session.ready}
          </Text>
        </View>

        <View style={styles.bookRow}>
          <BookCover book={book} width={44} />
          <View style={styles.flex}>
            <Text variant="bookTitleSmall" numberOfLines={1}>
              {book.title}
            </Text>
            <Text variant="small" color="textSecondary">
              {percent ? t().session.percentAt(percentAt(startPage, book.pages), startPage) : t().session.pageAt(startPage, book.pages)}
            </Text>
          </View>
        </View>

        <View style={styles.actions}>
          <Button label={running ? t().session.pause : elapsed ? t().session.resume : t().session.start} onPress={toggle} />
          {elapsed > 0 ? (
            <Button variant="secondary" label={t().session.end} onPress={stop} />
          ) : (
            <Button variant="quiet" label={percent ? t().session.onlyPercent : t().session.onlyPage} onPress={() => setPaging(true)} />
          )}
        </View>
      </Screen>

      <Sheet visible={ending} onClose={() => setEnding(false)} onHidden={run} title={t().progress.whereTitle} subtitle={t().session.readFor(clock(elapsed))}>
        {ending ? <EndForm book={book} startPage={startPage} mood={mood} onMood={setMood} onSave={save} /> : null}
      </Sheet>

      <PageSheet
        book={book}
        visible={paging}
        onClose={() => setPaging(false)}
        onSaved={() => goBack()}
        onFinished={() => setFinishing(true)}
      />

      <FinishSheet book={book} visible={finishing} onClose={() => setFinishing(false)} onHidden={() => goBack()} />
    </View>
  );
}

function Candle({ lit }: { lit: boolean }) {
  const flicker = useSharedValue(1);
  useEffect(() => {
    flicker.set(
      lit
        ? withRepeat(
            withSequence(
              withTiming(1.12, { duration: 380, easing: Easing.inOut(Easing.quad) }),
              withTiming(0.94, { duration: 460, easing: Easing.inOut(Easing.quad) }),
            ),
            -1,
            true,
          )
        : withTiming(0, { duration: 300 }),
    );
  }, [lit, flicker]);

  const flame = useAnimatedStyle(() => ({
    opacity: Math.min(1, flicker.value),
    transform: [{ scaleY: flicker.value || 0.01 }, { scaleX: 1 / Math.max(0.9, flicker.value) }],
  }));

  return (
    <View style={styles.candle}>
      <Animated.View style={[styles.flame, flame]}>
        <Svg width={60} height={80} viewBox="0 0 60 80">
          <Circle cx={30} cy={44} r={28} fill={colors.bulb} opacity={0.18} />
          <Path d="M30 18 C 40 32, 40 46, 30 52 C 20 46, 20 32, 30 18Z" fill="#F4B544" />
          <Path d="M30 32 C 34 38, 34 46, 30 50 C 26 46, 26 38, 30 32Z" fill="#FFF1C9" />
        </Svg>
      </Animated.View>
      <Svg width={60} height={110} viewBox="0 0 60 110">
        <Path d="M30 0 V10" stroke="#3A2A20" strokeWidth={2} />
        <Rect x={14} y={10} width={32} height={86} rx={4} fill="#F1E6D2" />
        <Path d="M38 10 C 38 22, 42 24, 42 32" stroke="#E2D4BC" strokeWidth={4} fill="none" />
        <Rect x={6} y={94} width={48} height={14} rx={6} fill="#B08A4E" />
      </Svg>
    </View>
  );
}

const styles = themed(() => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    justifyContent: 'space-between',
    paddingBottom: spacing.xl,
  },
  center: {
    alignItems: 'center',
    gap: spacing.md,
  },
  candle: {
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  flame: {
    marginBottom: -24,
    transformOrigin: 'bottom',
  },
  clock: {
    fontFamily: fonts.serifBold,
    fontSize: 64,
    lineHeight: 72,
    letterSpacing: -2,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.control,
    backgroundColor: colors.surface,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  actions: {
    gap: spacing.sm,
  },
}));
