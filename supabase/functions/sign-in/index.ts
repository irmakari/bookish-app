// Signs a reader in with their username and password. The username is
// turned into the account's email here, on the server, so the app never
// learns anyone's email: only a right password gets a session back.
//
// Called before there is a session, so it is deployed without JWT checks
// (`--no-verify-jwt`); the password itself is the check. Runs with the
// service role (SUPABASE_SERVICE_ROLE_KEY, set by Supabase), which the app
// never sees.

import { createClient } from 'npm:@supabase/supabase-js@2';

// The web app calls this from the browser, which asks first whether it may.
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// A wrong username and a wrong password look the same from outside.
const wrong = () => json({ error: 'invalid_credentials' });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'method' }, 405);

  let username = '';
  let password = '';
  try {
    const body = await req.json();
    username = typeof body.username === 'string' ? body.username.trim().replace(/^@/, '').toLowerCase() : '';
    password = typeof body.password === 'string' ? body.password : '';
  } catch {
    return json({ error: 'validation_failed' }, 400);
  }
  if (!/^[a-z0-9._]{3,20}$/.test(username) || !password) return wrong();

  const url = Deno.env.get('SUPABASE_URL')!;
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, key, options);

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id')
    .eq('handle', username)
    .maybeSingle();
  if (profileError) {
    console.error('sign-in profile', profileError);
    return json({ error: 'failed' }, 500);
  }
  if (!profile) return wrong();

  const { data: found, error: userError } = await admin.auth.admin.getUserById(profile.id);
  const email = found?.user?.email;
  if (userError || !email) return wrong();

  // A client of its own, so the session is not kept on the admin one. The
  // reader's address is passed on so Auth's rate limits count per reader,
  // not for everyone behind this function.
  const forwarded = req.headers.get('x-forwarded-for');
  const auth = createClient(url, key, {
    ...options,
    global: { headers: forwarded ? { 'X-Forwarded-For': forwarded } : {} },
  });
  const { data, error } = await auth.auth.signInWithPassword({ email, password });
  if (error) {
    // The address is given back only to someone who knows the password, so
    // the app can send the confirmation code to it.
    if (error.code === 'email_not_confirmed') return json({ error: error.code, email });
    return json({ error: error.code ?? 'invalid_credentials' });
  }

  return json({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
});
