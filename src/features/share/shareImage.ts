// Named apart from the browser's File, which the web share below uses.
import { File as DiskFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import { Platform, type View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { showToast } from '@/components/ui';
import { t } from '@/i18n';

// Story size: what Instagram and WhatsApp expect for a 9:16 card.
const STORY = { width: 1080, height: 1920 };

// Turns a card on screen into a picture and hands it to the system's share
// sheet. On the web, where there is no share sheet for files in most
// browsers, the picture is shared where it can be and downloaded otherwise.
// `natural` keeps the card's own shape instead of the story size, for a
// picture that is not 9:16 (the whole shelf).
export async function shareCard(card: RefObject<View | null>, options: { title: string; fileName: string; natural?: boolean }) {
  if (Platform.OS === 'web') return shareOnWeb(card, options);
  const uri = await captureRef(card, { format: 'png', quality: 1, result: 'tmpfile', ...(options.natural ? {} : STORY) });
  if (!(await Sharing.isAvailableAsync())) {
    showToast(t().shareCard.unavailable);
    return;
  }
  // The capture is saved under a random name, and on iOS that name is what
  // the reader sees and what the file is saved as: give it the card's own.
  const named = new DiskFile(Paths.cache, `${options.fileName}.png`);
  await new DiskFile(uri).move(named, { overwrite: true });
  await Sharing.shareAsync(named.uri, { mimeType: 'image/png', dialogTitle: options.title, UTI: 'public.png' });
}

async function shareOnWeb(card: RefObject<View | null>, { title, fileName }: { title: string; fileName: string }) {
  const dataUri = await captureRef(card, { format: 'png', quality: 1, result: 'data-uri' });
  const blob = await (await fetch(dataUri)).blob();
  const file = new File([blob], `${fileName}.png`, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (data: { files: File[] }) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    await nav.share({ files: [file], title }).catch(() => {});
    return;
  }
  const link = document.createElement('a');
  link.href = dataUri;
  link.download = file.name;
  link.click();
  showToast(t().shareCard.downloaded);
}
