import { t } from '@/i18n';

// The database refuses every shared write of a suspended account with this
// message (supabase/migrations/20261212010000_moderasyon.sql). Anywhere a write can fail, the
// reader is told why instead of being asked to check their connection.
const SUSPENDED = 'Account suspended';

export function isSuspendedError(error: { message?: string } | null | undefined): boolean {
  return !!error?.message?.includes(SUSPENDED);
}

export function suspendedOr(error: { message?: string } | null | undefined, fallback: string): string {
  return isSuspendedError(error) ? t().safety.suspended : fallback;
}
