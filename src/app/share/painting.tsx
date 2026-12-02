import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Text as RNText, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button, IconButton, Screen, Text, TopBar } from '@/components/ui';
import { daysOfMonth, monthNames } from '@/data/readingLog';
import { shareCard } from '@/features/share/shareImage';
import { PaintingCanvas } from '@/features/year/MonthPainting';
import { usePaintings } from '@/features/year/paintingChoice';
import { successFeedback } from '@/lib/haptics';
import { inWord, upperTr } from '@/lib/turkish';
import { fonts, spacing, themed } from '@/theme';

// The card is a thing of its own, the same in every theme: a striped wall
// with the painting hung on it while the month is under way, and a dark
// wall with gold once every day of the month has been read.
const WALL = { back: '#EDE6D6', stripe: '#E4DBC7', ink: '#3A2E22', soft: '#7A6A55' };
const NIGHT = { back: '#1B2233', stripe: '#212A3E', ink: '#F4EDE2', soft: '#C9B98F' };
const STRIPES = 9;

// A story-sized card of a month's painting, to share. Only "bookish" is
// written on it, never the reader's name.
export default function PaintingCardScreen() {
  const params = useLocalSearchParams<{ year?: string; month?: string }>();
  const now = new Date();
  const year = Number(params.year) || now.getFullYear();
  const month = params.month !== undefined && params.month !== '' ? Number(params.month) : now.getMonth();
  const painting = usePaintings()(year, month);
  const days = daysOfMonth(year, month);
  const painted = days.filter((day) => day.sessions.length > 0).length;
  const complete = painted === days.length;
  const look = complete ? NIGHT : WALL;

  const card = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const screen = useWindowDimensions();
  const width = Math.min(screen.width - spacing.screen * 2, 300);
  const height = (width * 16) / 9;
  // Sizes follow the card, so the picture is the same at any screen width.
  const unit = width / 300;

  const share = async () => {
    setBusy(true);
    try {
      await shareCard(card, { title: 'Tabloyu paylaş', fileName: `bookish-${year}-${month + 1}` });
      successFeedback();
    } finally {
      setBusy(false);
    }
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/painting'));

  return (
    <Screen scroll contentStyle={styles.content} edges={['top', 'bottom']}>
      <TopBar left={<IconButton plain icon="close" label="Kapat" onPress={close} />} title="Tablo kartı" />

      <View style={styles.stage}>
        <View
          ref={card}
          collapsable={false}
          style={[styles.card, { width, height, backgroundColor: look.back, padding: 24 * unit }]}
        >
          <View style={[StyleSheet.absoluteFill, styles.stripes]} pointerEvents="none">
            {Array.from({ length: STRIPES }, (_, index) => (
              <View key={index} style={[styles.stripe, { backgroundColor: index % 2 ? look.stripe : 'transparent' }]} />
            ))}
          </View>

          <RNText style={[styles.eyebrow, { color: look.soft, fontSize: 11 * unit, letterSpacing: 1.6 * unit }]}>
            {upperTr(complete ? 'Bu ay tamamlandı' : 'Ayın tablosu')}
          </RNText>

          <View style={styles.hang}>
            <View style={[styles.nail, { backgroundColor: look.soft, width: 6 * unit, height: 6 * unit }]} />
            <PaintingCanvas
              painting={painting}
              days={days.length}
              painted={painted}
              width={width * 0.74}
              label={`${painting.title}, ${days.length} parçadan ${painted} tanesi boyandı`}
            />
          </View>

          <View style={styles.words}>
            <RNText style={[styles.big, { color: look.ink, fontSize: 34 * unit, lineHeight: 40 * unit }]}>
              {complete ? `${inWord(monthNames[month])} her gün okudum` : `${painted} / ${days.length} gün`}
            </RNText>
            <RNText style={[styles.title, { color: look.ink, fontSize: 15 * unit }]} numberOfLines={1}>
              {painting.title}
            </RNText>
            <RNText style={[styles.artist, { color: look.soft, fontSize: 12 * unit }]} numberOfLines={1}>
              {painting.artist}
              {painting.year ? `, ${painting.year}` : ''}
            </RNText>
          </View>

          <RNText style={[styles.brand, { color: look.soft, fontSize: 18 * unit }]}>
            bookish · {monthNames[month]} {year}
          </RNText>
        </View>
      </View>

      <Text variant="small" color="textSecondary" align="center">
        {complete
          ? 'Ayın her günü okudun, tablo tamam. Kartta adın yazmaz, yalnızca bookish.'
          : 'Kartta adın yazmaz, yalnızca bookish. Okudukça tablo dolar; istediğin zaman yeniden paylaşabilirsin.'}
      </Text>
      <Button label="Paylaş" icon="share" loading={busy} onPress={share} />
    </Screen>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.xl,
  },
  stage: {
    alignItems: 'center',
  },
  card: {
    borderRadius: 16,
    overflow: 'hidden',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stripes: {
    flexDirection: 'row',
  },
  stripe: {
    flex: 1,
  },
  eyebrow: {
    fontFamily: fonts.sansStrong,
  },
  hang: {
    alignItems: 'center',
    gap: 6,
  },
  nail: {
    borderRadius: 999,
  },
  words: {
    alignItems: 'center',
    gap: 4,
  },
  big: {
    fontFamily: fonts.handStrong,
    textAlign: 'center',
  },
  title: {
    fontFamily: fonts.serifItalic,
    textAlign: 'center',
  },
  artist: {
    fontFamily: fonts.sansMedium,
    textAlign: 'center',
  },
  brand: {
    fontFamily: fonts.hand,
  },
}));
