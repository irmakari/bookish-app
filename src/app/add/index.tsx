import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon, type IconName, IconButton, Screen, showToast, Text } from '@/components/ui';
import { colors, radii, spacing, themed } from '@/theme';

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
  router.replace({ pathname: '/add/manual', params: { coverUri: result.assets[0].uri } });
}

export default function AddScreen() {
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const books: Way[] = [
    {
      icon: 'search',
      title: 'Ara',
      detail: 'Kitap adı ya da yazarla bul',
      onPress: () => router.replace('/add/search'),
    },
    {
      icon: 'barcode',
      title: 'Barkod tara',
      detail: 'Arka kapaktaki ISBN ile saniyeler içinde',
      onPress: () => router.replace('/add/scan'),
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
      onPress: () => router.replace('/add/manual'),
    },
  ];

  const more: Way[] = [
    {
      icon: 'quote',
      title: 'Alıntı ekle',
      detail: 'Okuduğun bir kitaptan altını çizdiğin satır',
      onPress: () => router.replace('/add/quote'),
    },
    {
      icon: 'feed',
      title: 'Gönderi paylaş',
      detail: 'Arkadaşlarının akışına bir inceleme ya da not',
      onPress: () => router.replace('/compose'),
    },
  ];

  return (
    <Screen scroll contentStyle={styles.content} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="eyebrow" color="textSecondary">
            Rafına ekle
          </Text>
          <Text variant="title">Yeni kitap</Text>
        </View>
        <IconButton icon="close" label="Kapat" onPress={close} />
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
      {ways.map((way, index) => (
        <Pressable
          key={way.title}
          accessibilityRole="button"
          onPress={way.onPress}
          style={({ pressed }) => [styles.row, index > 0 && styles.divider, pressed && styles.rowPressed]}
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
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  headerText: {
    gap: 2,
  },
  list: {
    borderRadius: radii.frame,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowPressed: {
    backgroundColor: colors.surfacePressed,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: radii.control,
    backgroundColor: colors.highlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
}));
