import { router } from 'expo-router';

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
