-- Push notifications: what friends do reaches the phone even when the app
-- is closed.
--
-- Events write a row to push_outbox, here in the database, so who gets
-- what is decided in one place and tested with row level security:
--   invite  a friend asks the reader into a challenge        (notify_friends)
--   joined  someone joins a challenge the reader made         (notify_friends)
--   chat    a message in a club the reader is in              (notify_chat)
--   postit  a friend leaves the reader a post-it              (notify_notes)
--   note    a friend shares a note on a book on the shelf     (notify_notes)
-- Nothing is written for readers without a phone to send to, for a switch
-- that is off, or between readers who have blocked each other. A busy chat
-- sends one notification per club every few minutes, not one a message.
--
-- The send-push edge function takes the waiting rows (claim_push_outbox)
-- and hands them to Expo's push service. The app calls it after each of
-- the actions above; any call sends everything waiting.
--
-- Phones register through register_push_token(). Push only reaches phones
-- with the build that has the push entitlement; until then no token is
-- registered and nothing is written. Safe to run twice.

-- ── 1. Phones ───────────────────────────────────────────────────────────────
create table if not exists public.push_tokens (
  token text primary key check (char_length(token) between 10 and 200),
  user_id uuid not null references auth.users on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);

create index if not exists push_tokens_user on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

drop policy if exists "Readers see their phones" on public.push_tokens;
create policy "Readers see their phones"
  on public.push_tokens for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Readers forget their phones" on public.push_tokens;
create policy "Readers forget their phones"
  on public.push_tokens for delete to authenticated
  using (user_id = (select auth.uid()));

-- A phone belongs to whoever signed in on it last.
create or replace function public.register_push_token(token text, platform text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  insert into public.push_tokens (token, user_id, platform)
  values (register_push_token.token, me, register_push_token.platform)
  on conflict on constraint push_tokens_pkey
  do update set user_id = me, platform = excluded.platform, updated_at = now();
end;
$$;

-- ── 2. The chat switch ──────────────────────────────────────────────────────
alter table public.profiles add column if not exists notify_chat boolean not null default true;

-- ── 3. Outbox ───────────────────────────────────────────────────────────────
create table if not exists public.push_outbox (
  id bigint generated always as identity primary key,
  recipient uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('invite', 'joined', 'chat', 'postit', 'note')),
  title text not null,
  body text not null,
  -- Where a tap opens the app.
  path text,
  -- Notifications of one thread (a club's chat) are grouped and thinned.
  thread text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists push_outbox_waiting on public.push_outbox (id) where sent_at is null;
create index if not exists push_outbox_thread on public.push_outbox (recipient, thread, created_at desc);

-- No policies: only the database and the send-push function touch it.
alter table public.push_outbox enable row level security;
revoke all on public.push_outbox from anon, authenticated;

-- ── 4. Writing to it ────────────────────────────────────────────────────────
create or replace function private.push(
  sender uuid, recipient uuid, kind text, title text, body text, path text, thread text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  wanted boolean;
begin
  if recipient is null or recipient = sender then
    return;
  end if;
  select case
           when kind in ('invite', 'joined') then p.notify_friends
           when kind = 'chat' then p.notify_chat
           else p.notify_notes
         end
    into wanted
  from public.profiles p where p.id = recipient;
  if not coalesce(wanted, false) then
    return;
  end if;
  if not exists (select 1 from public.push_tokens t where t.user_id = recipient) then
    return;
  end if;
  if exists (
    select 1 from public.blocks b
    where (b.blocker = sender and b.blocked = recipient) or (b.blocker = recipient and b.blocked = sender)
  ) then
    return;
  end if;
  -- A busy chat: one notification per thread every three minutes.
  if thread is not null and exists (
    select 1 from public.push_outbox o
    where o.recipient = push.recipient and o.thread = push.thread and o.created_at > now() - interval '3 minutes'
  ) then
    return;
  end if;
  insert into public.push_outbox (recipient, kind, title, body, path, thread)
  values (recipient, kind, left(title, 80), left(body, 160), path, thread);
end;
$$;

create or replace function private.reader_name(reader uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(trim(p.name), ''), '@' || p.handle, 'Bir okur') from public.profiles p where p.id = reader;
$$;

-- ── 5. The events ───────────────────────────────────────────────────────────
-- A friend asks the reader into a challenge.
create or replace function private.push_challenge_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  select * into c from public.challenges where id = new.challenge_id;
  perform private.push(
    new.inviter, new.invitee, 'invite',
    private.reader_name(new.inviter) || ' seni meydan okumaya çağırdı',
    '“' || c.title || '”. Katılmak için profiline bak.',
    '/profile');
  return new;
end;
$$;

drop trigger if exists push_challenge_invite on public.challenge_invites;
create trigger push_challenge_invite
  after insert on public.challenge_invites
  for each row execute function private.push_challenge_invite();

-- Someone joins a challenge the reader made.
create or replace function private.push_challenge_joined() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  select * into c from public.challenges where id = new.challenge_id;
  if c.owner = new.user_id then
    return new;
  end if;
  perform private.push(
    new.user_id, c.owner, 'joined',
    c.title,
    private.reader_name(new.user_id) || ' meydan okumana katıldı.',
    '/challenge/' || c.id);
  return new;
end;
$$;

drop trigger if exists push_challenge_joined on public.challenge_members;
create trigger push_challenge_joined
  after insert on public.challenge_members
  for each row execute function private.push_challenge_joined();

-- A message in a club's chat, to everyone else in the club.
create or replace function private.push_club_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  club_name text;
  member uuid;
begin
  select name into club_name from public.clubs where id = new.club_id;
  for member in select m.user_id from public.club_members m where m.club_id = new.club_id and m.user_id <> new.user_id loop
    perform private.push(
      new.user_id, member, 'chat',
      club_name,
      private.reader_name(new.user_id) || ': ' || new.body,
      '/club/' || new.club_id || '/chat',
      'club:' || new.club_id);
  end loop;
  return new;
end;
$$;

drop trigger if exists push_club_message on public.club_messages;
create trigger push_club_message
  after insert on public.club_messages
  for each row execute function private.push_club_message();

-- A post-it left for the reader. Its words stay in the app.
create or replace function private.push_postit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.push(
    new.from_user, new.to_user, 'postit',
    private.reader_name(new.from_user) || ' sana bir post-it bıraktı',
    '“' || coalesce((select title from public.books where id = new.book_id), 'Bir kitap') || '” kitabında',
    '/book/' || new.book_id);
  return new;
end;
$$;

drop trigger if exists push_postit on public.postits;
create trigger push_postit
  after insert on public.postits
  for each row execute function private.push_postit();

-- A note shared on a book, to friends who have the book on their shelf.
-- Only the page is said: the note itself opens when they reach it. Old
-- notes shared all at once from the legacy question send nothing.
create or replace function private.push_shared_note() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  friend uuid;
  title text;
begin
  if not new.shared or (tg_op = 'UPDATE' and (old.shared or old.legacy)) then
    return new;
  end if;
  select b.title into title from public.books b where b.id = new.book_id;
  for friend in
    select ub.user_id from public.user_books ub
    where ub.book_id = new.book_id and ub.user_id <> new.user_id
      and exists (select 1 from public.follows a where a.follower = new.user_id and a.followee = ub.user_id)
      and exists (select 1 from public.follows b where b.follower = ub.user_id and b.followee = new.user_id)
  loop
    perform private.push(
      new.user_id, friend, 'note',
      private.reader_name(new.user_id) || ' bir not bıraktı',
      '“' || coalesce(title, 'Bir kitap') || '”, ' || new.page || '. sayfaya gelince açılır.',
      '/book/' || new.book_id,
      'note:' || new.user_id || ':' || new.book_id);
  end loop;
  return new;
end;
$$;

drop trigger if exists push_shared_note on public.notes;
create trigger push_shared_note
  after insert or update of shared on public.notes
  for each row execute function private.push_shared_note();

-- ── 6. Sending ──────────────────────────────────────────────────────────────
-- For the send-push function: takes up to `batch` waiting rows, marks them
-- sent and returns them with their phones. Rows a week old are cleared.
create or replace function public.claim_push_outbox(batch int default 200)
returns table (id bigint, kind text, title text, body text, path text, thread text, tokens text[])
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_outbox o where o.created_at < now() - interval '7 days';
  return query
  with taken as (
    update public.push_outbox o set sent_at = now()
    where o.id in (
      select w.id from public.push_outbox w
      where w.sent_at is null
      order by w.id
      limit greatest(1, least(batch, 500))
      for update skip locked
    )
    returning o.id, o.recipient, o.kind, o.title, o.body, o.path, o.thread
  )
  select t.id, t.kind, t.title, t.body, t.path, t.thread,
         array(select p.token from public.push_tokens p where p.user_id = t.recipient)
  from taken t
  order by t.id;
end;
$$;

-- ── 7. Grants ───────────────────────────────────────────────────────────────
revoke all on function
  private.push(uuid, uuid, text, text, text, text, text), private.reader_name(uuid),
  private.push_challenge_invite(), private.push_challenge_joined(), private.push_club_message(),
  private.push_postit(), private.push_shared_note()
from public, anon, authenticated;

revoke all on function public.register_push_token(text, text) from public, anon;
grant execute on function public.register_push_token(text, text) to authenticated;

revoke all on function public.claim_push_outbox(int) from public, anon, authenticated;
grant execute on function public.claim_push_outbox(int) to service_role;
