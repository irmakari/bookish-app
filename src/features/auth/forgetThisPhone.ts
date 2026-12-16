import { Image } from 'expo-image';
import { Directory, File as DiskFile, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { forgetLocalCopies, picturesKept } from '@/features/auth/localCopies';
import { resetPercentMode } from '@/features/library/percentMode';
import { resetDust } from '@/features/shelf/dustStore';

// Everything of the account this phone still holds once it signs out, or the
// account is deleted: the stored copies (localCopies.ts), the few choices
// kept in memory without an id, the share cards left in the cache, the
// copies of pictures the reader took or chose, pictures of covers and readers
// in the image cache, and notifications still showing in Notification
// Center. Runs on every sign-out, whatever caused it, and never throws:
// signing out must not depend on any of it.
//
// Changes the reader made that have not been saved stay, with the pictures
// they need (localCopies.ts says why), unless `dropWritesOf` names the
// account they belong to: the reader signed it out on purpose, or deleted it.
export function forgetThisPhone(deleted = false, dropWritesOf: string | null = null) {
  forgetLocalCopies(deleted, localStorage, dropWritesOf);
  resetPercentMode();
  resetDust();
  if (Platform.OS === 'web') return;
  forgetShareCards();
  forgetPickedPictures(picturesKept());
  Image.clearMemoryCache().catch(() => {});
  Image.clearDiskCache().catch(() => {});
  Notifications.dismissAllNotificationsAsync().catch(() => {});
  Notifications.setBadgeCountAsync(0).catch(() => {});
}

// The pictures shareCard (features/share/shareImage.ts) leaves in the cache
// folder, named after their card.
function forgetShareCards() {
  try {
    for (const item of new Directory(Paths.cache).list()) {
      if (item instanceof DiskFile && item.name.endsWith('.png')) item.delete();
    }
  } catch (error) {
    console.warn('Share cards not removed', error instanceof Error ? error.message : error);
  }
}

// The copies the photo picker, the camera and the cropper leave in the cache
// folder of every picture the reader took or chose: a page of their journal,
// a cover, their own face. What was saved is on the server by now; these are
// only what is left over on the phone, except the ones changes still to be
// saved need (`kept`). The folders stay, their owners expect them.
const PICKED = ['ImagePicker', 'ImageManipulator'];

function forgetPickedPictures(kept: Set<string>) {
  for (const name of PICKED) {
    try {
      const folder = new Directory(Paths.cache, name);
      if (!folder.exists) continue;
      for (const item of folder.list()) if (!kept.has(item.name)) item.delete();
    } catch (error) {
      console.warn('Picked pictures not removed', error instanceof Error ? error.message : error);
    }
  }
}
