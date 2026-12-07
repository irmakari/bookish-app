import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button, type IconName, ListRow, PageHeader, Screen, SectionHeader, Sheet, useAfterSheet } from '@/components/ui';
import { pickCoverPhoto } from '@/features/book/coverCrop';
import { colors, spacing, themed } from '@/theme';
import { t } from '@/i18n';

type Way = { icon: IconName; title: string; detail: string; onPress: () => void };

// Opens the photo picker (or camera) for a cover, then the form to fill.
async function coverPhoto(camera: boolean) {
  const cover = await pickCoverPhoto(camera);
  if (!cover) return;
  router.push({ pathname: '/add/manual', params: { coverUri: cover.uri, spine: cover.spine } });
}

// A tab like the shelf and the feed: each way opens on top of this list, so
// going back from it returns here.
export default function AddScreen() {
  const s = t().add;
  // A cover photo, taken now or picked from the library: asked once the row
  // is tapped, and the camera or picker opens after the sheet has gone.
  const [choosing, setChoosing] = useState(false);
  const { after, run } = useAfterSheet();
  const choose = (camera: boolean) => {
    after(() => coverPhoto(camera));
    setChoosing(false);
  };
  const books: Way[] = [
    {
      icon: 'search',
      title: s.search,
      detail: s.searchDetail,
      onPress: () => router.push('/add/search'),
    },
    {
      icon: 'barcode',
      title: s.scan,
      detail: s.scanDetail,
      onPress: () => router.push('/add/scan'),
    },
    {
      icon: 'camera',
      title: s.photo,
      detail: s.photoDetail,
      onPress: () => setChoosing(true),
    },
    {
      icon: 'edit',
      title: s.manual,
      detail: s.manualDetail,
      onPress: () => router.push('/add/manual'),
    },
    {
      icon: 'puzzle',
      title: s.puzzle,
      detail: s.puzzleDetail,
      onPress: () => router.push({ pathname: '/add/manual', params: { puzzle: '1' } }),
    },
    {
      icon: 'calendar',
      title: s.planner,
      detail: s.plannerDetail,
      onPress: () => router.push('/add/planner'),
    },
  ];

  const more: Way[] = [
    {
      icon: 'feed',
      title: s.post,
      detail: s.postDetail,
      onPress: () => router.push('/compose'),
    },
    {
      icon: 'quote',
      title: s.quote,
      detail: s.quoteDetail,
      onPress: () => router.push('/add/quote'),
    },
  ];

  return (
    <Screen scroll contentStyle={styles.content}>
      <PageHeader eyebrow={s.eyebrow} title={s.title} />
      <List ways={books} />
      <SectionHeader title={s.or} />
      <List ways={more} />
      <Sheet visible={choosing} onClose={() => setChoosing(false)} onHidden={run} title={s.photo}>
        <View style={styles.choices}>
          <Button label={s.takePhoto} onPress={() => choose(true)} />
          <Button label={s.fromGallery} variant="secondary" onPress={() => choose(false)} />
        </View>
      </Sheet>
    </Screen>
  );
}

function List({ ways }: { ways: Way[] }) {
  return (
    <View style={styles.list}>
      {ways.map((way) => (
        <ListRow key={way.title} bare leading={way.icon} title={way.title} subtitle={way.detail} onPress={way.onPress} />
      ))}
    </View>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  // Plain rows on the page, parted by hairlines.
  list: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  choices: {
    gap: spacing.sm,
  },
}));
