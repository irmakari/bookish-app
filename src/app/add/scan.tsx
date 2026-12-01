import { requireOptionalNativeModule } from 'expo';
import { router } from 'expo-router';
import type { ComponentType } from 'react';
import { Platform } from 'react-native';

import { BackButton, EmptyState, Screen } from '@/components/ui';

// The camera lives in the app's native build, not in its JavaScript. A build
// made before the camera was added has no camera module, and importing
// expo-camera there throws as the app starts. So the camera screen is only
// loaded once the module is known to be there.
const hasCamera = Platform.OS === 'web' || !!requireOptionalNativeModule('ExpoCamera');

const ScanCamera: ComponentType | null = hasCamera
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('@/features/scan/ScanCamera').ScanCamera
  : null;

export default function ScanScreen() {
  if (ScanCamera) return <ScanCamera />;
  return (
    <Screen>
      <BackButton />
      <EmptyState
        title="Bu sürümde kamera yok"
        body="Barkod okutmak için uygulamanın yeni sürümünü yükle. O zamana kadar kitabı adıyla arayabilirsin."
        action={{ label: 'Kitap ara', onPress: () => router.replace('/add/search') }}
      />
    </Screen>
  );
}
