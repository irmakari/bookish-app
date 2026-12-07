import * as Linking from 'expo-linking';
import { Platform, Share } from 'react-native';

import { showToast } from '@/components/ui';
import { t } from '@/i18n';

import type { Challenge } from './challengeStore';

// Sends a challenge's invite link and code through the phone's share sheet;
// on the web, copies them. If neither works, at least shows the code.
export async function shareInvite(challenge: Challenge) {
  const link = Linking.createURL('/challenge/join', { queryParams: { code: challenge.inviteCode } });
  const message = t().challenge.inviteMessage(challenge.title, link, challenge.inviteCode);
  try {
    if (Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share) {
      await navigator.clipboard.writeText(message);
      showToast(t().challenge.inviteCopied);
      return;
    }
    await Share.share({ message });
  } catch {
    showToast(t().challenge.inviteCodeIs(challenge.inviteCode));
  }
}
