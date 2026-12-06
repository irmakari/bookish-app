import { t, locale } from '@/i18n';

// Calendar days as YYYY-MM-DD in the phone's own time zone, so "today"
// turns over at the reader's midnight, not at UTC's.
export function localIso(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIso(): string {
  return localIso();
}

// Days from one calendar day to another.
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
}

// A random UUID, for rows made on the phone before the server sees them.
export function uuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

// "şimdi", "5 dk önce", "3 sa önce", "dün", "4 gün önce", then a date;
// in English "now", "5 min ago" and so on.
export function timeAgo(iso: string): string {
  const time = t().time;
  const seconds = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (seconds < 60) return time.now;
  if (seconds < 3600) return time.minutesAgo(Math.floor(seconds / 60));
  if (seconds < 86400) return time.hoursAgo(Math.floor(seconds / 3600));
  const days = Math.floor(seconds / 86400);
  if (days === 1) return time.yesterday;
  if (days < 7) return time.daysAgo(days);
  if (days < 30) return time.weeksAgo(Math.floor(days / 7));
  return new Date(iso).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
}
