import { showToast } from '@/components/ui';
import { flushPush } from '@/features/notifications/push';
import { supabase } from '@/lib/supabase';
import { t } from '@/i18n';

// Reporting a post, a comment, a post-it, a club message, a club note, a
// club (its name and about) or a reader. The report goes to the admins (the
// admin screen's Şikâyetler tab, and a notification on their phones), who
// can remove what was reported and suspend its writer. The database copies the reported words and
// their writer from the item itself, so the phone sends only what and why.

export type ReportKind = 'post' | 'comment' | 'postit' | 'club_message' | 'profile' | 'club' | 'club_note';
export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'other';

export const REASONS: ReportReason[] = ['spam', 'harassment', 'inappropriate', 'other'];

export async function sendReport(kind: ReportKind, targetId: string, reason: ReportReason, details: string) {
  const { error } = await supabase
    .from('reports')
    .insert({ kind, target_id: targetId, reason, details: details.trim().slice(0, 500) });
  if (!error) {
    // The database queued a notification for the admins; send it on.
    flushPush();
    return true;
  }
  console.warn('Report not sent', error.message);
  showToast(
    error.message.includes('Too many reports')
      ? t().safety.tooMany
      : error.message.includes('Nothing to report')
        ? t().safety.goneContent
        : t().safety.sendFailed,
  );
  return false;
}
