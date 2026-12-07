import { confirm, showToast } from '@/components/ui';
import type { Friend } from '@/data/feed';
import { tapFeedback } from '@/lib/haptics';
import { t } from '@/i18n';

import { isFollowing, isFriend, toggleFollow } from './feedStore';

// The follow button everywhere: following happens at once, unfollowing asks
// first, since it can end a friendship (shared notes, post-its) and close a
// friends-only shelf at once. `shelfCloses` says whether theirs would, when
// the page knows it.
export async function followOrAsk(friend: Friend, shelfCloses = false) {
  tapFeedback();
  if (isFollowing(friend.id)) {
    const message = isFriend(friend.id) ? t().people.unfollowFriend(friend.name, shelfCloses) : '';
    if (!(await confirm(t().people.unfollowTitle(friend.name), message, t().people.unfollow))) return;
    // Still following once the question is answered (another tap may have
    // got there first).
    if (!isFollowing(friend.id)) return;
    toggleFollow(friend);
    showToast(t().people.unfollowed(friend.name));
  } else {
    toggleFollow(friend);
    showToast(t().people.followed(friend.name));
  }
}
