import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BackButton, Icon, type IconName, Screen, showToast, Text } from '@/components/ui';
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
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'],
    quality: 0.8,
    allowsEditing: true,
    aspect: [2, 3],
  };
  const result = camera
    ? await ImagePicker.launchCameraAsync(options).catch(() => null)
    : await ImagePicker.launchImageLibraryAsync(options);
  if (!result) {
    showToast('Bu cihazda kamera yok. Galeriden seçebilirsin');
    return;
  }
  if (result.canceled || !result.assets[0]) return;
  router.push({ pathname: '/add/manual', params: { coverUri: result.assets[0].uri } });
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
      <View style={styles.headerText}>
        <Text variant="eyebrow" color="textSecondary">
          Rafına ekle
        </Text>
        <Text variant="title">Yeni kitap</Text>
      </View>
      <List ways={books} />
      <Text variant="eyebrow" color="textSecondary">
        Ya da
      </Text>
      <List ways={more} />
    </Screen>
  );
}

function List({ ways }: { ways: Way[] }) {
  return (
    <View style={styles.list}>
      {ways.map((way) => (
        <Pressable
          key={way.title}
          accessibilityRole="button"
          onPress={way.onPress}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
        >
          <View style={styles.icon}>
            <Icon name={way.icon} size={20} />
          </View>
          <View style={styles.rowText}>
            <Text variant="bodyStrong">{way.title}</Text>
            <Text variant="small" color="textSecondary">
              {way.detail}
            </Text>
          </View>
          <Icon name="chevronRight" size={18} color="textMuted" />
        </Pressable>
      ))}
    </View>
  );
}

const styles = themed(() => ({
  content: {
    gap: spacing.lg,
  },
  headerText: {
    gap: 2,
    marginTop: -spacing.md,
    marginBottom: spacing.sm,
  },
  // Plain rows on the page, parted by hairlines.
  list: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  icon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
}));
