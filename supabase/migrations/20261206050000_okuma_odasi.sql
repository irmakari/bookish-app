-- The club's reading room: members sit down in the book café and read
-- together. Who is in the room, and where they sit, is kept here so every
-- member sees the same room.
--
--   1. profiles.avatar   the reader's avatar: body and colours, as made in
--                        the app's avatar editor.
--   2. room_sessions     one row per sitting: club, seat, book, when it
--                        started, breaks. Open while ended_at is null.
--   3. the room's RPCs   enter, change seat, break, "still reading", leave.
--                        Rows are written only through these.
--   4. a push            when the first reader sits down in an empty room,
--                        the club's other members hear of it (under the
--                        club chat switch).
--
-- A reader who forgets to get up: the phone asks "Hâlâ okuyor musun?" two
-- hours after the last confirmation; without an answer in half an hour, the
-- sitting counts as ended at the moment it was asked. That is done lazily:
-- a sitting whose confirmation is older than two and a half hours is closed
-- by whichever RPC next looks at the room, and the app does not show it.
--
-- Leaving, by hand or as above, writes the time read to reading_sessions,
-- so it counts for the candle and the stats like any other reading.
-- Safe to run twice.

-- ── 1. Avatar ───────────────────────────────────────────────────────────────
create or replace function private.valid_avatar(avatar jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select avatar is null or (
    jsonb_typeof(avatar) = 'object'
    and avatar ->> 'body' in ('woman', 'man')
    and coalesce(avatar ->> 'hair', '') ~ '^#[0-9a-fA-F]{6}$'
    and coalesce(avatar ->> 'sweater', '') ~ '^#[0-9a-fA-F]{6}$'
    and coalesce(avatar ->> 'trousers', '') ~ '^#[0-9a-fA-F]{6}$'
    and coalesce(avatar ->> 'eyes', '') ~ '^#[0-9a-fA-F]{6}$'
    and coalesce(avatar ->> 'lips', '') ~ '^#[0-9a-fA-F]{6}$'
    and octet_length(avatar::text) <= 400
  );
$$;

alter table public.profiles add column if not exists avatar jsonb;
alter table public.profiles drop constraint if exists profiles_avatar_valid;
alter table public.profiles add constraint profiles_avatar_valid check (private.valid_avatar(avatar));

-- ── 2. Sittings ─────────────────────────────────────────────────────────────
create table if not exists public.room_sessions (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  -- The chair in the café picture; the app knows the chairs.
  seat text not null check (seat ~ '^[a-z0-9-]{1,24}$'),
  book_id text references public.books on delete set null,
  -- The reader's own date when they sat down: the reading counts on it.
  day date not null,
  started_at timestamptz not null default now(),
  -- Last time the reader said they were still reading (or sat down).
  confirmed_at timestamptz not null default now(),
  -- On a break since, and how long earlier breaks took.
  paused_at timestamptz,
  paused_seconds int not null default 0 check (paused_seconds >= 0),
  ended_at timestamptz,
  minutes int check (minutes >= 0)
);

-- One open sitting per reader, one reader per chair.
create unique index if not exists room_sessions_one_per_reader on public.room_sessions (user_id) where ended_at is null;
create unique index if not exists room_sessions_one_per_seat on public.room_sessions (club_id, seat) where ended_at is null;
create index if not exists room_sessions_open on public.room_sessions (club_id) where ended_at is null;

alter table public.room_sessions enable row level security;

drop policy if exists "Members see their club's room" on public.room_sessions;
create policy "Members see their club's room"
  on public.room_sessions for select to authenticated
  using ((select public.is_club_member(club_id)) and not (select private.blocked_between(user_id)));

-- Written only through the functions below.
revoke insert, update, delete on public.room_sessions from anon, authenticated;
grant select on public.room_sessions to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.room_sessions;
exception when duplicate_object then null;
end $$;

-- ── 3. Ending a sitting ─────────────────────────────────────────────────────
-- Ends a sitting at `at`, counting its breaks, and writes the time read.
create or replace function private.end_room_session(sitting uuid, at timestamptz) returns int
language plpgsql security definer set search_path = '' as $$
declare
  s public.room_sessions;
  read_seconds int;
  read_minutes int;
begin
  select * into s from public.room_sessions where id = sitting and ended_at is null for update;
  if not found then
    return null;
  end if;
  at := greatest(at, s.started_at);
  read_seconds := extract(epoch from (coalesce(least(s.paused_at, at), at) - s.started_at))::int - s.paused_seconds;
  read_minutes := greatest(0, read_seconds / 60);
  update public.room_sessions set ended_at = at, paused_at = null, minutes = read_minutes where id = sitting;
  if read_minutes >= 1 and s.book_id is not null then
    -- Under the sitting's own id, so the app can show it before it reloads.
    insert into public.reading_sessions (id, user_id, book_id, day, pages, minutes)
    values (s.id, s.user_id, s.book_id, s.day, 0, read_minutes)
    on conflict (id) do nothing;
  end if;
  return read_minutes;
end;
$$;

-- Sittings nobody confirmed for two and a half hours end when they were
-- asked about, two hours after the last confirmation.
create or replace function private.close_forgotten(club uuid default null, reader uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  s record;
begin
  for s in
    select id, confirmed_at from public.room_sessions
    where ended_at is null
      and confirmed_at < now() - interval '150 minutes'
      and (club is null or club_id = club)
      and (reader is null or user_id = reader)
  loop
    perform private.end_room_session(s.id, s.confirmed_at + interval '2 hours');
  end loop;
end;
$$;

-- ── 4. The room's RPCs ──────────────────────────────────────────────────────
-- Sits the reader down. A sitting open elsewhere ends first. Fails with
-- 23505 when the chair has just been taken: the app picks another.
create or replace function public.enter_room(club uuid, seat text, book text, day date)
returns public.room_sessions
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  mine public.room_sessions;
  was_empty boolean;
  member uuid;
  club_name text;
begin
  if me is null or not public.is_club_member(club) then
    raise exception 'Not a member' using errcode = '42501';
  end if;
  perform private.close_forgotten(club);
  for mine in select * from public.room_sessions where user_id = me and ended_at is null loop
    perform private.end_room_session(mine.id, now());
  end loop;
  was_empty := not exists (select 1 from public.room_sessions r where r.club_id = club and r.ended_at is null);
  insert into public.room_sessions (club_id, user_id, seat, book_id, day)
  values (club, me, seat, (select b.id from public.books b where b.id = book), coalesce(day, current_date))
  returning * into mine;

  -- The first one in: the others hear the room has someone in it.
  if was_empty then
    select c.name into club_name from public.clubs c where c.id = club;
    for member in select m.user_id from public.club_members m where m.club_id = club and m.user_id <> me loop
      perform private.push(
        me, member, 'room',
        club_name,
        private.reader_name(me) || ' okuma odasında. Gel, yanına otur.',
        '/club/' || club || '/room',
        'room:' || club);
    end loop;
  end if;
  return mine;
end;
$$;

create or replace function public.move_room_seat(seat text) returns public.room_sessions
language plpgsql security definer set search_path = '' as $$
declare
  mine public.room_sessions;
begin
  select * into mine from public.room_sessions where user_id = (select auth.uid()) and ended_at is null;
  if not found then
    raise exception 'Not in a room' using errcode = 'P0002';
  end if;
  perform private.close_forgotten(mine.club_id);
  update public.room_sessions set seat = move_room_seat.seat where id = mine.id returning * into mine;
  return mine;
end;
$$;

-- A break starts or ends. Coming back from a break counts as "still reading".
create or replace function public.pause_room(paused boolean) returns public.room_sessions
language plpgsql security definer set search_path = '' as $$
declare
  mine public.room_sessions;
begin
  update public.room_sessions r set
    paused_at = case when paused then coalesce(r.paused_at, now()) else null end,
    paused_seconds = r.paused_seconds
      + case when not paused and r.paused_at is not null then extract(epoch from now() - r.paused_at)::int else 0 end,
    confirmed_at = now()
  where r.user_id = (select auth.uid()) and r.ended_at is null
  returning * into mine;
  return mine;
end;
$$;

-- "Hâlâ okuyor musun?" "Evet."
create or replace function public.still_reading() returns public.room_sessions
language plpgsql security definer set search_path = '' as $$
declare
  mine public.room_sessions;
begin
  perform private.close_forgotten(null, (select auth.uid()));
  update public.room_sessions set confirmed_at = now()
  where user_id = (select auth.uid()) and ended_at is null
  returning * into mine;
  return mine;
end;
$$;

-- Gets up. Returns the minutes read, or null when the reader was not sitting.
create or replace function public.leave_room() returns int
language plpgsql security definer set search_path = '' as $$
declare
  mine uuid;
begin
  select id into mine from public.room_sessions where user_id = (select auth.uid()) and ended_at is null;
  if mine is null then
    return null;
  end if;
  return private.end_room_session(mine, now());
end;
$$;

-- The reader's open sitting, after closing it if it was forgotten. The app
-- asks on start, so a sitting carries on after the app was closed.
create or replace function public.my_room_session() returns public.room_sessions
language plpgsql security definer set search_path = '' as $$
declare
  mine public.room_sessions;
begin
  perform private.close_forgotten(null, (select auth.uid()));
  select * into mine from public.room_sessions where user_id = (select auth.uid()) and ended_at is null;
  return mine;
end;
$$;

-- ── 5. The push ─────────────────────────────────────────────────────────────
alter table public.push_outbox drop constraint if exists push_outbox_kind_check;
alter table public.push_outbox add constraint push_outbox_kind_check
  check (kind in ('invite', 'joined', 'chat', 'postit', 'note', 'room'));

-- As in the push migration, with the room under the club chat switch.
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
           when kind in ('chat', 'room') then p.notify_chat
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

-- ── 6. Grants ───────────────────────────────────────────────────────────────
revoke all on function
  private.end_room_session(uuid, timestamptz), private.close_forgotten(uuid, uuid),
  private.push(uuid, uuid, text, text, text, text, text)
from public, anon, authenticated;

revoke all on function
  public.enter_room(uuid, text, text, date), public.move_room_seat(text), public.pause_room(boolean),
  public.still_reading(), public.leave_room(), public.my_room_session()
from public, anon;
grant execute on function
  public.enter_room(uuid, text, text, date), public.move_room_seat(text), public.pause_room(boolean),
  public.still_reading(), public.leave_room(), public.my_room_session()
to authenticated;
