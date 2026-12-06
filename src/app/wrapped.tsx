import { router, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { UpperText } from '@/components/ui';
import type { Book } from '@/data/books';
import { monthNames, weekdayInitials, weekdayNames, wrappedYear, yearInBooks } from '@/data/readingLog';
import { BookCover } from '@/features/book/BookCover';
import { tapFeedback } from '@/lib/haptics';
import { useToday } from '@/lib/today';
import { colors, fonts, radii, spacing } from '@/theme';
import { locale, t } from '@/i18n';

// How long each card stays before the next, unless tapped on.
const CARD_MS = 6000;

// Every line here is a fixed template filled with real numbers from the
// reading log. Nothing is written by a model, so nothing can go wrong in a
// way the reader would share.
type Card = { background: string; ink: string; soft: string; body: ReactNode };

// Opened from a link there may be nothing behind it; land on the profile.
function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/profile');
}

export default function WrappedScreen() {
  // Drawn again when the day turns over.
  useToday();
  const insets = useSafeAreaInsets();
  // A year from the link (Stats opens any year's), else the one in season.
  const params = useLocalSearchParams<{ year?: string }>();
  const shown = Number(params.year) || wrappedYear();
  const year = yearInBooks(shown);
  const cards = buildCards(year, shown);
  const [index, setIndex] = useState(0);
  const progress = useSharedValue(0);
  const card = cards[index];

  const go = (by: number) => {
    const next = index + by;
    if (next < 0) return;
    if (next >= cards.length) {
      close();
      return;
    }
    tapFeedback();
    setIndex(next);
  };

  // The bar along the top fills while a card is up, then moves on.
  useEffect(() => {
    const advance = () => setIndex((current) => (current + 1 < cards.length ? current + 1 : current));
    progress.set(0);
    progress.set(
      withTiming(1, { duration: CARD_MS, easing: Easing.linear }, (done) => {
        if (done) scheduleOnRN(advance);
      }),
    );
    return () => cancelAnimation(progress);
  }, [index, cards.length, progress]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <View style={[styles.root, { backgroundColor: card.background, paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.bars}>
        {cards.map((_, position) => (
          <View key={position} style={[styles.bar, { backgroundColor: withOpacity(card.ink, 0.25) }]}>
            {position < index ? <View style={[styles.barFill, { width: '100%', backgroundColor: card.ink }]} /> : null}
            {position === index ? (
              <Animated.View style={[styles.barFill, { backgroundColor: card.ink }, fill]} />
            ) : null}
          </View>
        ))}
      </View>
      <View style={styles.top}>
        {/* A name, not Turkish: capitals as written, no dotted İ. */}
        <Text style={[styles.brand, { color: card.soft }]}>BOOKISH WRAPPED · {shown}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t().common.close} onPress={close} hitSlop={12}>
          <Text style={[styles.close, { color: card.ink }]}>✕</Text>
        </Pressable>
      </View>

      <Animated.View key={index} entering={FadeInDown.duration(420)} style={styles.body}>
        {card.body}
      </Animated.View>

      {/* Tap the left third to go back, anywhere else to go on. */}
      <View style={[StyleSheet.absoluteFill, styles.taps]} pointerEvents="box-none">
        <Pressable accessibilityLabel={t().stats.previous} style={styles.tapBack} onPress={() => go(-1)} />
        <Pressable accessibilityLabel={t().stats.next} style={styles.tapNext} onPress={() => go(1)} />
      </View>
      <View style={{ height: insets.bottom + spacing.lg }} />
    </View>
  );
}

function withOpacity(hex: string, alpha: number) {
  const value = parseInt(hex.slice(1), 16);
  return `rgba(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255}, ${alpha})`;
}

const CREAM = '#FBFAF6';
const INK = '#1F2422';

function buildCards(year: ReturnType<typeof yearInBooks>, shown: number): Card[] {
  const cards: Card[] = [];
  const words = t().wrapped;
  const number = (value: number) => value.toLocaleString(locale());

  // Nothing finished yet: one gentle card instead of a story of zeros.
  if (year.finished.length === 0) {
    return [
      {
        background: colors.brand,
        ink: CREAM,
        soft: colors.brandSoft,
        body: (
          <View style={styles.center}>
            <UpperText style={[styles.eyebrow, { color: colors.brandSoft }]}>{words.eyebrow}</UpperText>
            <Text style={[styles.giant, { color: CREAM }]}>{shown}</Text>
            <Text style={[styles.lead, { color: colors.brandSoft, textAlign: 'center' }]}>
              {words.empty}
            </Text>
          </View>
        ),
      },
    ];
  }

  cards.push({
    background: colors.brand,
    ink: CREAM,
    soft: colors.brandSoft,
    body: (
      <View style={styles.center}>
        <UpperText style={[styles.eyebrow, { color: colors.brandSoft }]}>{words.eyebrow}</UpperText>
        <Text style={[styles.giant, { color: CREAM }]}>{shown}</Text>
        <Text style={[styles.lead, { color: colors.brandSoft }]}>
          {words.intro(year.finished.length)}
        </Text>
        <Spines books={year.palette} board="#3A281E" />
      </View>
    ),
  });

  cards.push({
    background: colors.brandSoft,
    ink: INK,
    soft: colors.brand,
    body: (
      <View style={styles.stack}>
        <UpperText style={[styles.eyebrow, { color: colors.brand }]}>{words.finishedThisYear}</UpperText>
        <Text style={[styles.huge, { color: INK }]}>{year.finished.length}</Text>
        <Text style={[styles.headline, { color: INK }]}>{words.bookWord(year.finished.length)}</Text>
        {/* Only what was logged: a reader who never timed a session is not
            told they read for 0 hours. */}
        {year.pages || year.hours || year.readingDays ? (
          <View style={styles.rows}>
            {year.pages ? (
              <Fact ink={INK} soft={colors.brand} value={number(year.pages)} label={words.pagesTurned} />
            ) : null}
            {year.hours ? <Fact ink={INK} soft={colors.brand} value={words.hours(year.hours)} label={words.spentReading} /> : null}
            {year.readingDays ? (
              <Fact ink={INK} soft={colors.brand} value={t().common.days(year.readingDays)} label={words.withABook} />
            ) : null}
          </View>
        ) : null}
        {year.hours >= 2 ? (
          <Text style={[styles.small, { color: colors.brand }]}>
            {words.films(year.hours, Math.round(year.hours / 2))}
          </Text>
        ) : null}
      </View>
    ),
  });

  cards.push({
    background: colors.caseBackDeep,
    ink: CREAM,
    soft: colors.brandMuted,
    body: (
      <View style={styles.stack}>
        <UpperText style={[styles.eyebrow, { color: colors.brandMuted }]}>{words.colours}</UpperText>
        <Text style={[styles.headline, { color: CREAM }]}>{words.coloursTitle}</Text>
        <View style={styles.spacer} />
        <Spines books={year.palette} board="#1A120D" tall />
        <View style={styles.swatches}>
          {year.palette.map((book) => (
            <View key={book.id} style={[styles.swatch, { backgroundColor: book.spine }]} />
          ))}
        </View>
        <Text style={[styles.small, { color: colors.brandMuted }]}>{words.coloursNote}</Text>
      </View>
    ),
  });

  const most = Math.max(...year.byMonth, 1);
  const topMonth = year.topMonth;
  if (topMonth !== null) cards.push({
    background: '#F7F5EF',
    ink: INK,
    soft: colors.brand,
    body: (
      <View style={styles.stack}>
        <UpperText style={[styles.eyebrow, { color: colors.brand }]}>{words.topMonth}</UpperText>
        <Text style={[styles.headline, { color: INK }]}>{monthNames[topMonth]}</Text>
        <Text style={[styles.lead, { color: colors.brand }]}>
          {words.topMonthLine(number(year.byMonth[topMonth]))}
        </Text>
        <View style={styles.spacer} />
        <View style={styles.chart}>
          {year.byMonth.map((pages, month) => (
            <View key={month} style={styles.chartColumn}>
              <View
                style={[
                  styles.chartBar,
                  {
                    height: Math.max(4, (pages / most) * 200),
                    backgroundColor: month === topMonth ? colors.brand : colors.brandSoft,
                  },
                ]}
              />
              <Text style={[styles.chartLabel, { color: colors.brand }]}>{monthNames[month].slice(0, 1)}</Text>
            </View>
          ))}
        </View>
      </View>
    ),
  });

  const busiest = Math.max(...year.byWeekday, 1);
  const topWeekday = year.topWeekday;
  if (topWeekday !== null) cards.push({
    background: '#5C7457',
    ink: CREAM,
    soft: '#DCE5D0',
    body: (
      <View style={styles.stack}>
        <UpperText style={[styles.eyebrow, { color: '#DCE5D0' }]}>{words.rhythm}</UpperText>
        <Text style={[styles.headline, { color: CREAM }]}>{words.weekdayYours(weekdayNames[topWeekday])}</Text>
        <Text style={[styles.lead, { color: '#DCE5D0' }]}>{words.rhythmLine}</Text>
        <View style={styles.spacer} />
        <View style={styles.week}>
          {year.byWeekday.map((pages, day) => {
            const size = 14 + (pages / busiest) * 30;
            return (
              <View key={day} style={styles.weekColumn}>
                <View style={styles.dotBox}>
                  <View
                    style={{
                      width: size,
                      height: size,
                      borderRadius: size,
                      backgroundColor: day === topWeekday ? '#F4D58D' : 'rgba(251,247,240,0.55)',
                    }}
                  />
                </View>
                <Text style={[styles.chartLabel, { color: '#DCE5D0' }]}>{weekdayInitials[day]}</Text>
              </View>
            );
          })}
        </View>
      </View>
    ),
  });

  // Only with two different books to set side by side.
  if (year.longest && year.shortest && year.longest.id !== year.shortest.id) {
    cards.push({
      background: '#C8A27A',
      ink: INK,
      soft: colors.brand,
      body: (
        <View style={styles.stack}>
          <UpperText style={[styles.eyebrow, { color: colors.brand }]}>{words.extremes}</UpperText>
          <Text style={[styles.headline, { color: INK }]}>{words.extremesTitle}</Text>
          <View style={styles.spacer} />
          <View style={styles.pair}>
            <Extreme book={year.longest} label={words.longest} />
            <Extreme book={year.shortest} label={words.shortest} />
          </View>
          <Text style={[styles.small, { color: colors.brand }]}>
            {words.apart(year.longest.pages - year.shortest.pages)}
          </Text>
        </View>
      ),
    });
  }

  // Only when one author really stood out: with one book each, any pick
  // would be a coin toss.
  const topAuthor = year.topAuthor && year.topAuthor.count > 1 ? year.topAuthor : null;
  if (topAuthor) {
    cards.push({
      background: '#8E2F2A',
      ink: CREAM,
      soft: '#F3D9C2',
      body: (
        <View style={styles.center}>
          <UpperText style={[styles.eyebrow, { color: '#F3D9C2' }]}>{words.author}</UpperText>
          <Text style={[styles.name, { color: CREAM }]}>{topAuthor.name}</Text>
          <Text style={[styles.lead, { color: '#F3D9C2' }]}>
            {words.authorLine(topAuthor.count)}
          </Text>
        </View>
      ),
    });
  }

  if (year.fiveStars.length) {
    cards.push({
      background: '#F7F5EF',
      ink: INK,
      soft: colors.brand,
      body: (
        <View style={styles.stack}>
          <UpperText style={[styles.eyebrow, { color: colors.brand }]}>{words.fiveStars}</UpperText>
          <Text style={[styles.headline, { color: INK }]}>{words.fiveStarsTitle}</Text>
          <View style={styles.spacer} />
          <View style={styles.polaroids}>
            {year.fiveStars.slice(0, 4).map((book, position) => (
              <View
                key={book.id}
                style={[styles.polaroid, { transform: [{ rotate: `${[-5, 4, 3, -4][position]}deg` }] }]}
              >
                <BookCover book={book} width={104} />
                <Text style={styles.polaroidHand} numberOfLines={1}>
                  {book.title}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ),
    });
  }

  cards.push({
    background: colors.brand,
    ink: CREAM,
    soft: colors.brandSoft,
    body: (
      <View style={styles.stack}>
        <UpperText style={[styles.eyebrow, { color: colors.brandSoft }]}>{words.summary}</UpperText>
        <View style={styles.summary}>
          <View style={styles.summaryCovers}>
            {year.palette.slice(0, 8).map((book) => (
              <BookCover key={book.id} book={book} width={58} />
            ))}
          </View>
          <View style={styles.summaryGrid}>
            {[
              { value: String(year.finished.length), label: words.bookWord(year.finished.length) },
              ...(year.pages ? [{ value: number(year.pages), label: words.pageWord(year.pages) }] : []),
              ...(topMonth !== null ? [{ value: monthNames[topMonth], label: words.busiestMonth }] : []),
              ...(topAuthor ? [{ value: topAuthor.name, label: words.authorOfYear, wide: true }] : []),
            ].map((fact) => (
              <View key={fact.label} style={'wide' in fact ? styles.whole : styles.half}>
                <Fact ink={INK} soft="#5F6862" value={fact.value} label={fact.label} />
              </View>
            ))}
          </View>
          <Text style={styles.summaryBrand}>bookish · {shown}</Text>
        </View>
        {/* Sharing comes with its own piece of work; until then no button
            that does nothing. */}
      </View>
    ),
  });

  return cards;
}

function Fact({ ink, soft, value, label }: { ink: string; soft: string; value: string; label: string }) {
  return (
    <View style={styles.fact}>
      <Text style={[styles.factValue, { color: ink }]} numberOfLines={1}>
        {value}
      </Text>
      <Text style={[styles.factLabel, { color: soft }]}>{label}</Text>
    </View>
  );
}

function Extreme({ book, label }: { book: Book; label: string }) {
  return (
    <View style={styles.extreme}>
      <BookCover book={book} width={120} />
      <UpperText style={[styles.eyebrow, { color: colors.brand }]}>{label}</UpperText>
      <Text style={styles.extremeTitle} numberOfLines={2}>
        {book.title}
      </Text>
      <Text style={styles.factLabel}>{t().common.pages(book.pages)}</Text>
    </View>
  );
}

// The year's books standing in a row on a board, like a small shelf.
function Spines({ books, board, tall = false }: { books: Book[]; board: string; tall?: boolean }) {
  const height = tall ? 150 : 96;
  return (
    <View style={styles.spinesWrap}>
      <View style={styles.spines}>
        {books.map((book, index) => (
          <View
            key={book.id}
            style={{
              width: Math.max(10, Math.min(28, 6 + book.pages / 30)),
              height: height * (0.78 + ((index * 37) % 20) / 100),
              backgroundColor: book.spine,
              borderTopLeftRadius: 2,
              borderTopRightRadius: 2,
              borderLeftWidth: 1,
              borderLeftColor: 'rgba(255,255,255,0.15)',
            }}
          />
        ))}
      </View>
      <View style={[styles.spinesBoard, { backgroundColor: board }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingHorizontal: spacing.screen,
  },
  bars: {
    flexDirection: 'row',
    gap: 4,
  },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 2,
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    zIndex: 2,
  },
  brand: {
    fontFamily: fonts.sansStrong,
    fontSize: 12,
    letterSpacing: 1.2,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
  },
  taps: {
    flexDirection: 'row',
    top: 110,
  },
  tapBack: {
    flex: 1,
  },
  tapNext: {
    flex: 2,
  },
  center: {
    alignItems: 'center',
    gap: spacing.lg,
  },
  stack: {
    gap: spacing.sm,
  },
  spacer: {
    height: spacing.xl,
  },
  eyebrow: {
    fontFamily: fonts.sansStrong,
    fontSize: 12,
    letterSpacing: 1.6,
  },
  giant: {
    fontFamily: fonts.serifBold,
    fontSize: 104,
    lineHeight: 112,
    letterSpacing: -4,
  },
  huge: {
    fontFamily: fonts.serifBold,
    fontSize: 128,
    lineHeight: 132,
    letterSpacing: -5,
  },
  headline: {
    fontFamily: fonts.serifBold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -0.8,
  },
  name: {
    fontFamily: fonts.serifBold,
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -1,
    textAlign: 'center',
  },
  lead: {
    fontFamily: fonts.sans,
    fontSize: 17,
    lineHeight: 25,
    textAlign: 'left',
  },
  small: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 20,
    marginTop: spacing.lg,
  },
  rows: {
    gap: spacing.md,
    marginTop: spacing.xl,
  },
  fact: {
    gap: 0,
  },
  factValue: {
    fontFamily: fonts.sansBold,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.6,
  },
  factLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 13,
    lineHeight: 18,
    color: '#5F6862',
  },
  spinesWrap: {
    alignSelf: 'stretch',
  },
  spines: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 2,
  },
  spinesBoard: {
    height: 10,
    borderRadius: 2,
  },
  swatches: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing.xl,
  },
  swatch: {
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
  },
  chartColumn: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  chartBar: {
    width: '100%',
    borderRadius: 4,
  },
  chartLabel: {
    fontFamily: fonts.sansMedium,
    fontSize: 11,
  },
  week: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  weekColumn: {
    alignItems: 'center',
    gap: 8,
  },
  dotBox: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pair: {
    flexDirection: 'row',
    gap: spacing.xl,
    alignItems: 'flex-end',
  },
  extreme: {
    flex: 1,
    gap: 6,
  },
  extremeTitle: {
    fontFamily: fonts.serifBold,
    fontSize: 18,
    lineHeight: 22,
    color: INK,
  },
  polaroids: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  polaroid: {
    padding: 8,
    paddingBottom: 4,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    width: 120,
    shadowColor: '#2A1F1A',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  polaroidHand: {
    fontFamily: fonts.hand,
    fontSize: 17,
    lineHeight: 24,
    color: INK,
    maxWidth: 104,
  },
  summary: {
    marginTop: spacing.md,
    padding: spacing.xl - 4,
    gap: spacing.lg,
    borderRadius: radii.frame,
    backgroundColor: CREAM,
  },
  summaryCovers: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.md,
  },
  half: {
    width: '50%',
  },
  whole: {
    width: '100%',
  },
  close: {
    fontSize: 20,
    lineHeight: 22,
    fontFamily: fonts.sansMedium,
  },
  summaryBrand: {
    fontFamily: fonts.hand,
    fontSize: 20,
    color: '#5F6862',
    textAlign: 'center',
  },
});
