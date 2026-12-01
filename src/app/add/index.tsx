import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { View } from 'react-native';

import { BackButton, type IconName, ListRow, PageHeader, Screen, SectionHeader, showToast } from '@/components/ui';
import { cropCoverPhoto } from '@/features/book/coverCrop';
import { goBack } from '@/lib/navigation';
import { colors, spacing, themed } from '@/theme';

type Way = { icon: IconName; title: string; detail: string; onPress: () => void };

// Opens the photo picker (or camera) for a cover, then the form to fill.
async function coverPhoto(camera: boolean) {
  // The system photo picker needs no permission; only the camera does.
  if (camera) {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showToast('Kamera izni verilmedi. Ayarlar’dan açabilirsin');
      return;
    }
  }
  // No system crop: on iOS it is always square. Our own crop page follows,
  // with its frame shaped to the book.
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.9 };
  const result = camera
    ? await ImagePicker.launchCameraAsync(options).catch(() => null)
    : await ImagePicker.launchImageLibraryAsync(options);
  if (!result) {
    showToast('Bu cihazda kamera yok. Galeriden seçebilirsin');
    return;
  }
  if (result.canceled || !result.assets[0]) return;
  const cover = await cropCoverPhoto(result.assets[0].uri);
  if (!cover) return;
  router.push({ pathname: '/add/manual', params: { coverUri: cover.uri, spine: cover.spine } });
}

export default function AddScreen() {
  // Each way opens on top of this list, so going back from it returns here.
  const close = () => goBack();

  const books: Way[] = [
    {
      icon: 'search',
      title: 'Ara',
      detail: 'Kitap adı ya da yazarla bul',
      onPress: () => router.push('/add/search'),
    },
    {
      icon: 'barcode',
      title: 'Barkod tara',
      detail: 'Arka kapaktaki ISBN ile saniyeler içinde',
      onPress: () => router.push('/add/scan'),
    },
    {
      icon: 'camera',
      title: 'Kapağın fotoğrafını çek',
      detail: 'Kendi baskının kapağıyla rafına ekle',
      onPress: () => coverPhoto(true),
    },
    {
      icon: 'photo',
      title: 'Galeriden kapak seç',
      detail: 'Daha önce çektiğin bir kapak fotoğrafı',
      onPress: () => coverPhoto(false),
    },
    {
      icon: 'edit',
      title: 'Elle ekle',
      detail: 'Katalogda olmayan bir kitap',
      onPress: () => router.push('/add/manual'),
    },
  ];

  const more: Way[] = [
    {
      icon: 'quote',
      title: 'Alıntı ekle',
      detail: 'Okuduğun bir kitaptan altını çizdiğin satır',
      onPress: () => router.push('/add/quote'),
    },
    {
      icon: 'feed',
      title: 'Gönderi paylaş',
      detail: 'Arkadaşlarının akışına bir inceleme ya da not',
      onPress: () => router.push('/compose'),
    },
  ];

  return (
    <Screen scroll contentStyle={styles.content}>
      <BackButton onPress={close} />
      <PageHeader style={styles.header} eyebrow="Rafına ekle" title="Yeni kitap" />
      <List ways={books} />
      <SectionHeader title="Ya da" />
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
  header: {
    marginTop: -spacing.md,
    marginBottom: spacing.sm,
  },
  // Plain rows on the page, parted by hairlines.
  list: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}));
