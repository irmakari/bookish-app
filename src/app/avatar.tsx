import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';

import { Button, Chip, Screen, showToast, Text, TopBar } from '@/components/ui';
import {
  type Avatar,
  type Body,
  DEFAULT_AVATAR,
  EYES,
  HAIR,
  inCafeLight,
  LIPS,
  saveAvatar,
  SWEATER,
  type Swatch,
  TROUSERS,
  useSavedAvatar,
} from '@/features/avatar/avatar';
import { FigureImage } from '@/features/avatar/FigureImage';
import { STAND_MAN, STAND_SIZE, STAND_WOMAN } from '@/features/avatar/figures';
import { tapFeedback } from '@/lib/haptics';
import { goBack } from '@/lib/navigation';
import { colors, radii, spacing, themed } from '@/theme';

// The avatar editor: the reader's character standing in the café's light,
// and a row of colours for each part. Nothing changes until it is saved.
// The first time a reader goes to the reading room, they come here first
// (`first`, with the club to go on to); after that it is reached from the
// settings.
//
// Saved with the account, so the reader's clubs see it in their rooms.

type Part = 'hair' | 'sweater' | 'trousers' | 'eyes' | 'lips';

const ROWS: { part: Part; title: string; swatches: Swatch[]; womanOnly?: boolean }[] = [
  { part: 'hair', title: 'Saç', swatches: HAIR },
  { part: 'sweater', title: 'Kazak', swatches: SWEATER },
  { part: 'trousers', title: 'Pantolon', swatches: TROUSERS },
  { part: 'eyes', title: 'Göz', swatches: EYES },
  // The man's lips are barely coloured in his picture: there is nothing to tint.
  { part: 'lips', title: 'Dudak', swatches: LIPS, womanOnly: true },
];

const BODIES: { body: Body; label: string }[] = [
  { body: 'woman', label: 'Kadın' },
  { body: 'man', label: 'Erkek' },
];

// The character stands on the page itself, with a soft shadow under the feet.
const SHADOW = require('../../assets/cafe/avatar-shadow.png');
const SWATCH = 40;

export default function AvatarScreen() {
  const { first, club } = useLocalSearchParams<{ first?: string; club?: string }>();
  const saved = useSavedAvatar();
  const [draft, setDraft] = useState<Avatar>(saved ?? DEFAULT_AVATAR);
  const { height: windowHeight } = useWindowDimensions();

  const figure = draft.body === 'woman' ? STAND_WOMAN : STAND_MAN;
  const size = STAND_SIZE[draft.body];
  const figureHeight = Math.min(300, Math.round(windowHeight * 0.32));
  // The two pictures are drawn at slightly different heights: the man stands
  // a little shorter, as he does in the café.
  const height = figureHeight * (size.height / STAND_SIZE.woman.height);
  const width = height * (size.width / size.height);

  const set = (change: Partial<Avatar>) => {
    tapFeedback();
    setDraft((current) => ({ ...current, ...change }));
  };

  const save = () => {
    saveAvatar(draft);
    if (first && club) {
      router.replace({ pathname: '/club/[id]/room', params: { id: club } });
      return;
    }
    showToast(saved ? 'Avatarın güncellendi' : 'Avatarın hazır');
    goBack('/');
  };

  return (
    <Screen padded={false} edges={['top', 'bottom']}>
      <TopBar
        title={first ? 'Avatarını oluştur' : 'Avatarın'}
        subtitle={first ? 'Okuma odasında senin yerine oturacak' : undefined}
        style={styles.bar}
      />
      <View style={[styles.stage, { height: figureHeight + spacing.xl * 2 }]}>
        <Image source={SHADOW} contentFit="fill" style={[styles.floor, { width: width * 0.9, height: width * 0.18 }]} />
        <FigureImage figure={figure} avatar={draft} width={width} height={height} />
      </View>

      <ScrollView contentContainerStyle={styles.rows} showsVerticalScrollIndicator={false}>
        <View style={styles.row}>
          <Text variant="label" color="textSecondary">
            Karakter
          </Text>
          <View style={styles.bodies}>
            {BODIES.map(({ body, label }) => (
              <Chip key={body} label={label} selected={draft.body === body} onPress={() => set({ body })} />
            ))}
          </View>
        </View>
        {ROWS.filter((row) => !row.womanOnly || draft.body === 'woman').map(({ part, title, swatches }) => {
          const chosen = swatches.find((swatch) => swatch.color === draft[part]);
          return (
            <View key={part} style={styles.row}>
              <Text variant="label" color="textSecondary">
                {title}
                {chosen ? <Text variant="label" color="textMuted">{`  ·  ${chosen.name}`}</Text> : null}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.swatches}
                style={styles.swatchRow}
              >
                {swatches.map((swatch) => (
                  <ColorDot
                    key={swatch.color}
                    swatch={swatch}
                    selected={swatch.color === draft[part]}
                    onPress={() => set({ [part]: swatch.color })}
                  />
                ))}
              </ScrollView>
            </View>
          );
        })}
        <Text variant="caption" color="textMuted">
          {first ? "Sonra Ayarlar'dan istediğin zaman değiştirebilirsin. " : ''}Şimdilik yalnız bu telefonda saklanıyor;
          kulüptekiler henüz görmüyor.
        </Text>
      </ScrollView>

      <View style={styles.footer}>
        <Button label={first ? 'Odaya gir' : 'Kaydet'} onPress={save} />
      </View>
    </Screen>
  );
}

// A colour to choose, shown as it looks in the café's light.
function ColorDot({ swatch, selected, onPress }: { swatch: Swatch; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={swatch.name}
      accessibilityState={{ selected }}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={({ pressed }) => [styles.dotRing, selected && styles.dotRingSelected, pressed && styles.pressed]}
    >
      <View style={[styles.dot, { backgroundColor: inCafeLight(swatch.color) }]} />
    </Pressable>
  );
}

const styles = themed(() => ({
  bar: {
    paddingHorizontal: spacing.lg,
  },
  stage: {
    marginHorizontal: spacing.screen,
    marginTop: spacing.sm,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: spacing.xl,
    overflow: 'hidden',
  },
  floor: {
    position: 'absolute',
    bottom: spacing.xl - 12,
  },
  rows: {
    gap: spacing.lg,
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
  },
  row: {
    gap: spacing.sm,
  },
  bodies: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  swatchRow: {
    marginHorizontal: -spacing.screen,
  },
  swatches: {
    gap: spacing.sm,
    paddingHorizontal: spacing.screen,
  },
  dotRing: {
    width: SWATCH + 8,
    height: SWATCH + 8,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotRingSelected: {
    borderColor: colors.text,
  },
  dot: {
    width: SWATCH,
    height: SWATCH,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
  },
  pressed: {
    opacity: 0.7,
  },
  footer: {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.sm,
  },
}));
