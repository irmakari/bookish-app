import { showToast } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { t } from '@/i18n';

// Reporting a post, a comment, a post-it, a club message or a reader. The
// report goes to the admins (the admin screen's Şikâyetler tab), who can
// remove what was reported. The database copies the reported words and
// their writer from the item itself, so the phone sends only what and why.

export type ReportKind = 'post' | 'comment' | 'postit' | 'club_message' | 'profile';
export type ReportReason = 'spam' | 'harassment' | 'inappropriate' | 'other';

export const REASONS: ReportReason[] = ['spam', 'harassment', 'inappropriate', 'other'];

export async function sendReport(kind: ReportKind, targetId: string, reason: ReportReason, details: string) {
  const { error } = await supabase
    .from('reports')
    .insert({ kind, target_id: targetId, reason, details: details.trim().slice(0, 500) });
  if (!error) return true;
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
