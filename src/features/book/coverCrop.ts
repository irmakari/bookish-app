import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { showToast } from '@/components/ui';
import type { CoverPhoto } from '@/lib/bookPhoto';

// The crop page is a route, but the forms that open it want an answer back,
// so it is opened through this and the answer comes back as a promise.
let waiting: ((cover: CoverPhoto | null) => void) | null = null;

// Opens the crop page on a picked photo. Resolves with the cut cover and
// its spine colour, or null when the reader backs out.
export function cropCoverPhoto(uri: string): Promise<CoverPhoto | null> {
  waiting?.(null);
  return new Promise((resolve) => {
    waiting = resolve;
    router.push({ pathname: '/add/crop', params: { uri } });
  });
}

// Called by the crop page as it closes, with what the reader chose.
export function finishCoverCrop(cover: CoverPhoto | null) {
  const resolve = waiting;
  waiting = null;
  resolve?.(cover);
}

// A photo of a cover, taken with the camera or picked from the library, then
// framed on the crop page. Null when the reader backs out at any step.
export async function pickCoverPhoto(camera: boolean): Promise<CoverPhoto | null> {
  // The system photo picker needs no permission; only the camera does.
  if (camera) {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showToast('Kamera izni verilmedi. Ayarlar’dan açabilirsin');
      return null;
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
    return null;
  }
  if (result.canceled || !result.assets[0]) return null;
  return cropCoverPhoto(result.assets[0].uri);
}
