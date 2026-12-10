import { router } from 'expo-router';

import type { IconName } from '@/components/ui';
import type { Strings } from '@/i18n';

import { pickCoverPhoto } from './coverCrop';

// Opens the camera or the photo picker for a cover, then the form to fill.
// The camera asks for its permission itself, as it opens.
export async function addFromCoverPhoto(camera: boolean) {
  const cover = await pickCoverPhoto(camera);
  if (!cover) return;
  router.push({ pathname: '/add/manual', params: { coverUri: cover.uri, spine: cover.spine } });
}

export type QuickAction = {
  key: string;
  labelKey: keyof Strings['tabs']['quick'];
  icon: IconName;
  run: () => void;
};

// The ways in, held down from the round button in the middle of the tab
// bar: left to right along its arc. The arc, the gesture and the screen
// reader's actions all read this list, so a way is added or moved here.
export const QUICK_ADD: QuickAction[] = [
  { key: 'search', labelKey: 'search', icon: 'search', run: () => router.push('/add/search') },
  { key: 'scan', labelKey: 'scan', icon: 'barcode', run: () => router.push('/add/scan') },
  { key: 'camera', labelKey: 'camera', icon: 'camera', run: () => addFromCoverPhoto(true) },
  { key: 'gallery', labelKey: 'gallery', icon: 'photo', run: () => addFromCoverPhoto(false) },
  { key: 'manual', labelKey: 'manual', icon: 'edit', run: () => router.push('/add/manual') },
  { key: 'post', labelKey: 'post', icon: 'feed', run: () => router.push('/compose') },
];
