// Sends the notifications waiting in push_outbox to readers' phones through
// Expo's push service. The database decides who gets what (see the
// push_bildirimleri migration); this only delivers. The app calls it after
// an invite, a join, a chat message, a post-it or a shared note, and any
// call sends everything waiting, so a call that never came is made up by
// the next one.
//
// Runs with the service role (SUPABASE_SERVICE_ROLE_KEY, set by Supabase
// for every function). Any signed-in reader may call it: it sends nothing
// but what is already waiting, and nothing comes back but a count.

import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const EXPO_PUSH = 'https://exp.host/--/api/v2/push/send';
// Expo takes at most 100 messages a request.
const CHUNK = 100;

type Waiting = {
  id: number;
  kind: string;
  title: string;
  body: string;
  path: string | null;
  thread: string | null;
  tokens: string[];
};

type Ticket = { status: 'ok' | 'error'; details?: { error?: string } };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'unauthorized' }, 401);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return json({ error: 'unauthorized' }, 401);

  const { data, error } = await admin.rpc('claim_push_outbox', { batch: 300 });
  if (error) {
    console.error('send-push claim', error);
    return json({ error: 'failed' }, 500);
  }

  // One message per phone.
  const messages = (data as Waiting[]).flatMap((row) =>
    row.tokens.map((to) => ({
      to,
      title: row.title,
      body: row.body,
      sound: 'default',
      data: { path: row.path, kind: row.kind },
      // Groups a club's chat together in the notification list.
      ...(row.thread ? { threadId: row.thread } : {}),
    })),
  );

  // Phones Expo says are gone are forgotten, so they are not tried again.
  const gone: string[] = [];
  for (let start = 0; start < messages.length; start += CHUNK) {
    const chunk = messages.slice(start, start + CHUNK);
    try {
      const response = await fetch(EXPO_PUSH, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(chunk),
      });
      const result = (await response.json()) as { data?: Ticket[] };
      (result.data ?? []).forEach((ticket, index) => {
        if (ticket.status === 'error' && ticket.details?.error === 'DeviceNotRegistered') gone.push(chunk[index].to);
      });
    } catch (sendError) {
      // These rows are marked sent already; a lost notification is not
      // worth sending twice.
      console.error('send-push expo', sendError);
    }
  }

  if (gone.length) {
    const { error: forgetError } = await admin.from('push_tokens').delete().in('token', gone);
    if (forgetError) console.error('send-push forget', forgetError);
  }

  return json({ sent: messages.length });
});
