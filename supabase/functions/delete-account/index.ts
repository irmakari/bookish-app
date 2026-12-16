// Deletes the signed-in reader's account for good. Their files go first
// (avatar, journal and planner photos, cover photos nobody else needs), then
// the account itself, which takes every row under it along (on delete
// cascade). The covers others still need stay, owned by no one. If a file
// cannot be removed the account is left as it is, so asking again finishes
// the job instead of leaving files behind with no owner.
//
// Runs with the service role (SUPABASE_SERVICE_ROLE_KEY, set by Supabase
// for every function), which the app never sees. The caller is known only
// from their own sign-in token.

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

// The web app calls this from the browser, which asks first whether it may.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const PAGE = 1000;

// Every file under a folder, however deep. Storage lists one level at a
// time; a folder comes back as an entry without an id.
async function filesUnder(admin: SupabaseClient, bucket: string, folder: string): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: PAGE, offset });
    if (error) throw error;
    for (const item of data) {
      const path = `${folder}/${item.name}`;
      if (item.id === null) paths.push(...(await filesUnder(admin, bucket, path)));
      else paths.push(path);
    }
    if (data.length < PAGE) return paths;
  }
}

async function remove(admin: SupabaseClient, bucket: string, paths: string[]) {
  for (let start = 0; start < paths.length; start += PAGE) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(start, start + PAGE));
    if (error) throw error;
  }
}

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
  const uid = auth.user.id;

  try {
    // Their own pictures: the avatar, every journal photo and every planner
    // photo (a planner's cover and pages, shared ones too).
    for (const bucket of ['avatars', 'journal', 'planners']) {
      await remove(admin, bucket, await filesUnder(admin, bucket, uid));
    }

    // Cover photos belong to the books they added by hand, and those books
    // stay in the shared catalogue. A cover stays while someone else still
    // has that book on their shelf; every other file in their folder goes.
    const { data: added, error: addedError } = await admin
      .from('books')
      .select('id, cover_path')
      .eq('created_by', uid)
      .not('cover_path', 'is', null);
    if (addedError) throw addedError;

    const ids = added.map((book) => book.id as string);
    const shared = new Set<string>();
    if (ids.length) {
      const { data: others, error: othersError } = await admin
        .from('user_books')
        .select('book_id')
        .in('book_id', ids)
        .neq('user_id', uid);
      if (othersError) throw othersError;
      for (const row of others) shared.add(row.book_id as string);
    }

    const keep = new Set(added.filter((book) => shared.has(book.id)).map((book) => book.cover_path as string));
    await remove(admin, 'covers', (await filesUnder(admin, 'covers', uid)).filter((path) => !keep.has(path)));

    // Books whose cover is gone no longer point at it.
    const orphaned = added.filter((book) => !shared.has(book.id)).map((book) => book.id as string);
    if (orphaned.length) {
      const { error } = await admin.from('books').update({ cover_path: null }).in('id', orphaned);
      if (error) throw error;
    }

    // The covers that stay are still theirs in storage, and Supabase does
    // not delete an account that owns files: they are let go of first
    // (docs/taslak/hesap_silme_kapaklari.sql).
    if (keep.size) {
      const { error } = await admin.rpc('release_kept_covers', { reader: uid, paths: [...keep] });
      if (error) throw error;
    }

    const { error: deleteError } = await admin.auth.admin.deleteUser(uid);
    if (deleteError) throw deleteError;
  } catch (error) {
    console.error('delete-account', uid, error);
    return json({ error: 'failed' }, 500);
  }

  return json({ ok: true });
});
