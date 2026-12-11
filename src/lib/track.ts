import { supabase } from '@/lib/supabase';

// The few moments worth counting that the server cannot see for itself:
// a full shelf, a swap from the box, a limit reached. Only the admin screen
// reads them, as totals. Nothing a reader writes or reads goes in here.
export type EventName = 'shelf_full' | 'shelf_swap' | 'postit_limit' | 'decor_limit' | 'club_limit';

// Sent and forgotten: a count missed is better than a reader held up or
// shown an error for it.
export function track(name: EventName, details: Record<string, string | number | boolean> = {}) {
  supabase.rpc('track', { event: name, details }).then(
    () => {},
    () => {},
  );
}
