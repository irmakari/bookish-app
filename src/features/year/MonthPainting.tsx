import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Path, Rect, Text as SvgText } from 'react-native-svg';

import { Button, Text } from '@/components/ui';
import { paintings } from '@/data/paintings';
import { specialGroups } from '@/data/specialPaintings';
import { daysOfMonth, monthNames, paintedDays, readOn, TODAY } from '@/data/readingLog';
import { useLibrary } from '@/features/library/libraryStore';
import { tapFeedback } from '@/lib/haptics';
import { colors, fonts, spacing, themed } from '@/theme';

import { choosePainting, usePaintings } from './paintingChoice';
import { type Painting, paintingFor, type Piece, piecesOf } from './paintings';
import { t } from '@/i18n';

// The canvas is a thing of its own, the same in every theme.
const LINEN = '#F3EEE1';
const GRID = '#DAD2C0';
const NUMBER = '#ADA491';
const MAT = '#FBF9F1';

const MAX_WIDTH = 360;
// Frame and mat, at full size and on the collection wall.
const FRAME = 10;
const MAT_WIDTH = 8;
const SMALL_FRAME = 5;
const SMALL_MAT = 3;
// Each stone sits a hair inside its square, so the linen shows between them.
const INSET = 0.04;
const STONE = 1 - INSET * 2;
// A painting to pick from, in the row under the canvas.
const CHOICE = 84;

type MonthPaintingProps = {
  year: number;
  month: number;
  // On its own page, whose header already names the month.
  inPage?: boolean;
  // In a sheet: given the way to the share screen, to take once the sheet
  // has gone (iOS shows one modal at a time).
  leave?: (go: () => void) => void;
};

// A month as a diamond painting: every day with some reading sets the next
// piece of the picture, so a month read every day ends as a finished
// painting. A day missed is a piece left as bare canvas, nothing more.
export function MonthPainting({ year, month, inPage = false, leave }: MonthPaintingProps) {
  useLibrary();
  const [width, setWidth] = useState(0);
  const [choosing, setChoosing] = useState(false);

  const days = daysOfMonth(year, month);
  const painting = usePaintings()(year, month);

  const painted = paintedDays(year, month);
  const complete = painted === days.length;
  const thisMonth = TODAY.slice(0, 7) === days[0].date.slice(0, 7);
  const readToday = thisMonth && readOn(TODAY);

  const words = t().art;
  const headline = complete ? painting.title : words.pieces(painted, days.length);
  const line = complete
    ? words.completeLine(painting.artist, painting.year)
    : !thisMonth
      ? words.leftEmpty(painting.title, days.length - painted)
      : readToday
        ? words.todayIn(painting.title)
        : painted > 0
          ? words.readToday(painting.title)
          : words.everyDay(painting.title);

  return (
    <View style={styles.root} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      <View style={styles.head}>
        {inPage ? null : (
          <Text variant="eyebrow" color="textSecondary">
            {t().art.ofMonth(monthNames[month])}
          </Text>
        )}
        <Text variant="heading">{headline}</Text>
        <Text variant="small" color="textSecondary">
          {line}
        </Text>
      </View>

      {width > 0 ? (
        <PaintingCanvas
          painting={painting}
          days={days.length}
          painted={painted}
          fresh={readToday}
          width={Math.min(width, MAX_WIDTH)}
          label={t().painting.a11y(monthNames[month], painted, days.length)}
        />
      ) : null}

      <View style={styles.legend}>
        {painting.palette.map((entry, index) => (
          <View key={entry.key} style={styles.swatch}>
            <View style={[styles.chip, { backgroundColor: entry.color }]} />
            <Text variant="caption" color="textSecondary">
              {index + 1}
            </Text>
          </View>
        ))}
      </View>

      {/* A finished painting is the moment worth showing. */}
      {complete ? (
        <Button
          icon="share"
          label={words.share}
          onPress={() => {
            const go = () => router.push({ pathname: '/share/painting', params: { year: String(year), month: String(month) } });
            if (leave) leave(go);
            else go();
          }}
        />
      ) : null}

      {/* This month's canvas can be swapped for a special one; what is
          already painted carries over. */}
      {thisMonth ? (
        <View style={styles.choosing}>
          <Button
            variant="quiet"
            label={choosing ? t().common.ok : words.change}
            onPress={() => setChoosing(!choosing)}
          />
          {choosing ? <PaintingPicker year={year} month={month} /> : null}
        </View>
      ) : null}
    </View>
  );
}

// Every painting the month can be painted as, shown finished so each can be
// told apart: the artworks, the month's own first, then the special ones by
// group. Picking one sets it at once.
export function PaintingPicker({ year, month }: { year: number; month: number }) {
  useLibrary();
  const days = daysOfMonth(year, month).length;
  const own = paintingFor(month);
  const painting = usePaintings()(year, month);
  const groups = [
    { title: t().art.groups.art, paintings: [own, ...paintings.filter((entry) => entry.id !== own.id)] },
    ...specialGroups,
  ];

  return (
    <View style={styles.groups}>
      {groups.map((group, groupIndex) => (
        <View key={group.title} style={styles.group}>
          <Text variant="eyebrow" color="textSecondary">
            {group.title}
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choices}>
            {group.paintings.map((choice) => {
              const isOwn = choice.id === own.id;
              return (
                <Choice
                  key={choice.id}
                  painting={choice}
                  title={choice.title}
                  note={isOwn ? t().art.monthsPainting : groupIndex === 0 ? choice.artist : undefined}
                  label={isOwn ? t().art.ownLabel(choice.title, monthNames[month]) : choice.title}
                  days={days}
                  painted={days}
                  picked={painting.id === choice.id}
                  onPick={() => choosePainting(year, month, isOwn ? null : choice.id)}
                />
              );
            })}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}

type ChoiceProps = {
  painting: Painting;
  title: string;
  note?: string;
  label: string;
  days: number;
  painted: number;
  picked: boolean;
  onPick: () => void;
};

// One painting to pick from: small and framed, ringed when it is the one.
function Choice({ painting, title, note, label, days, painted, picked, onPick }: ChoiceProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: picked }}
      accessibilityLabel={label}
      onPress={() => {
        tapFeedback();
        onPick();
      }}
      style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]}
    >
      <View style={[styles.choiceFrame, picked && styles.choicePicked]}>
        <PaintingCanvas painting={painting} days={days} painted={painted} width={CHOICE} small label="" />
      </View>
      <Text variant="caption" color={picked ? 'text' : 'textSecondary'} numberOfLines={1}>
        {title}
      </Text>
      {note ? (
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {note}
        </Text>
      ) : null}
    </Pressable>
  );
}

type PaintingCanvasProps = {
  painting: Painting;
  // Pieces the painting is cut into: the days of its month.
  days: number;
  // How many of them are set, from the first.
  painted: number;
  // The last set piece went in today, and fades in.
  fresh?: boolean;
  // Outer width, frame included.
  width: number;
  // Hung small among others: a thinner frame, and no colour numbers, which
  // could not be read at that size.
  small?: boolean;
  label: string;
};

// The framed canvas: set stones where the pieces are painted, and the bare
// linen with its colour numbers where they are not.
export function PaintingCanvas({
  painting,
  days,
  painted,
  fresh = false,
  width,
  small = false,
  label,
}: PaintingCanvasProps) {
  const pieces = piecesOf(painting, days);
  const columns = painting.rows[0].length;
  const rows = painting.rows.length;

  // Today's piece is laid on top and fades in; the rest is already there.
  const latest = fresh && painted > 0 ? pieces[painted - 1] : null;
  const settled = pieces.slice(0, latest ? painted - 1 : painted);
  const bare = pieces.slice(painted);

  const canvas = width - (small ? SMALL_FRAME + SMALL_MAT : FRAME + MAT_WIDTH) * 2;
  const size = { width: canvas, height: (canvas * rows) / columns };
  const viewBox = `0 0 ${columns} ${rows}`;

  return (
    <View style={[styles.frame, small && styles.smallFrame]} accessibilityRole="image" accessibilityLabel={label}>
      <View style={[styles.mat, small && styles.smallMat]}>
        <View style={size}>
          <Svg {...size} viewBox={viewBox}>
            <Rect width={columns} height={rows} fill={LINEN} />
            <Path d={gridLines(columns, rows)} stroke={GRID} strokeWidth={0.03} />
            {(small ? [] : bare).flatMap((piece) =>
              piece.cells.map((cell) => (
                <SvgText
                  key={cell}
                  x={(cell % columns) + 0.5}
                  y={Math.floor(cell / columns) + 0.68}
                  fontSize={0.5}
                  fontFamily={fonts.sansMedium}
                  textAnchor="middle"
                  fill={NUMBER}
                >
                  {piece.colour + 1}
                </SvgText>
              )),
            )}
            <Stones pieces={settled} palette={painting.palette} columns={columns} />
          </Svg>
          {latest ? (
            <Animated.View
              key={painted}
              entering={FadeIn.delay(350).duration(900)}
              style={StyleSheet.absoluteFill}
              pointerEvents="none"
            >
              <Svg {...size} viewBox={viewBox}>
                <Stones pieces={[latest]} palette={painting.palette} columns={columns} />
              </Svg>
            </Animated.View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

// How tall a small painting hangs at a given width, for the empty hooks
// beside it on the wall.
export function smallPaintingHeight(width: number, painting: Painting): number {
  const canvas = width - (SMALL_FRAME + SMALL_MAT) * 2;
  return (canvas * painting.rows.length) / painting.rows[0].length + (SMALL_FRAME + SMALL_MAT) * 2;
}

// The set stones of some pieces: one path per colour, then a glint on the
// top corner and a shade on the bottom one, so each reads as a cut stone.
function Stones({
  pieces,
  palette,
  columns,
}: {
  pieces: Piece[];
  palette: { key: string; color: string }[];
  columns: number;
}) {
  const cells = pieces.flatMap((piece) => piece.cells);
  if (cells.length === 0) return null;
  const at = (cell: number) => ({ x: cell % columns, y: Math.floor(cell / columns) });

  return (
    <>
      {palette.map((entry, colour) => {
        const own = pieces.filter((piece) => piece.colour === colour).flatMap((piece) => piece.cells);
        if (own.length === 0) return null;
        const d = own
          .map((cell) => {
            const { x, y } = at(cell);
            return `M${x + INSET} ${y + INSET}h${STONE}v${STONE}h${-STONE}z`;
          })
          .join('');
        return <Path key={entry.key} d={d} fill={entry.color} />;
      })}
      <Path
        d={cells
          .map((cell) => {
            const { x, y } = at(cell);
            return `M${x + 0.14} ${y + 0.14}h0.4l-0.4 0.4z`;
          })
          .join('')}
        fill="#FFFFFF"
        opacity={0.26}
      />
      <Path
        d={cells
          .map((cell) => {
            const { x, y } = at(cell);
            return `M${x + 0.86} ${y + 0.86}h-0.4l0.4 -0.4z`;
          })
          .join('')}
        fill="#000000"
        opacity={0.13}
      />
    </>
  );
}

function gridLines(columns: number, rows: number): string {
  let d = '';
  for (let x = 1; x < columns; x += 1) d += `M${x} 0V${rows}`;
  for (let y = 1; y < rows; y += 1) d += `M0 ${y}H${columns}`;
  return d;
}

const styles = themed(() => ({
  root: {
    gap: spacing.lg,
  },
  head: {
    gap: 2,
  },
  frame: {
    alignSelf: 'center',
    padding: FRAME - 2,
    borderWidth: 2,
    borderRadius: 4,
    backgroundColor: colors.caseFrame,
    borderTopColor: colors.caseFrameLight,
    borderLeftColor: colors.caseFrameLight,
    borderBottomColor: colors.caseFrameDark,
    borderRightColor: colors.caseFrameDark,
    shadowColor: colors.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  smallFrame: {
    padding: SMALL_FRAME - 2,
    borderRadius: 3,
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  mat: {
    padding: MAT_WIDTH,
    backgroundColor: MAT,
  },
  smallMat: {
    padding: SMALL_MAT,
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  swatch: {
    alignItems: 'center',
    gap: 4,
  },
  choosing: {
    gap: spacing.md,
  },
  groups: {
    gap: spacing.lg,
  },
  group: {
    gap: spacing.sm,
  },
  choices: {
    gap: spacing.md,
    paddingBottom: spacing.xs,
  },
  choice: {
    width: CHOICE + 8,
    alignItems: 'center',
    gap: 2,
  },
  choicePressed: {
    opacity: 0.7,
  },
  // Room for the ring round the one that is picked.
  choiceFrame: {
    padding: 2,
    borderWidth: 2,
    borderRadius: 6,
    borderColor: 'transparent',
    marginBottom: spacing.xs,
  },
  choicePicked: {
    borderColor: colors.accent,
  },
  chip: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
}));
