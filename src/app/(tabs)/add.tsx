import { router } from 'expo-router';
import { View } from 'react-native';

import { type IconName, ListRow, PageHeader, Screen, SectionHeader } from '@/components/ui';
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
      onPress: () => coverPhoto(true),
    },
    {
      icon: 'photo',
      title: s.gallery,
      detail: s.galleryDetail,
      onPress: () => coverPhoto(false),
    },
    {
      icon: 'edit',
      title: s.manual,
      detail: s.manualDetail,
      onPress: () => router.push('/add/manual'),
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
      icon: 'quote',
      title: s.quote,
      detail: s.quoteDetail,
      onPress: () => router.push('/add/quote'),
    },
    {
      icon: 'feed',
      title: s.post,
      detail: s.postDetail,
      onPress: () => router.push('/compose'),
    },
  ];

  return (
    <Screen scroll contentStyle={styles.content}>
      <PageHeader eyebrow={s.eyebrow} title={s.title} />
      <List ways={books} />
      <SectionHeader title={s.or} />
      <List ways={more} />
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
}));
