-- Open clubs, and a line in the chat when someone comes or goes.
-- TASLAK: supabase/migrations/20261211000000_acik_kulupler.sql olarak taşındı. Push'u
-- kullanıcı çalıştırır. Mevcut kulüplere dokunmaz: hepsi davetli kalır.
--
-- 1. A club is invite-only (as until now) or open. An open club shows in the
--    clubs tab of readers who are not in it, with its name, about, book and
--    how many readers it has; nothing else about it shows before joining.
--    Anyone can join it without the code, while it has a free seat. Clubs
--    whose owner the reader has blocked (or who blocked them) and clubs of
--    hidden admin accounts are left out.
-- 2. Whenever someone joins a club (by code or open) or leaves it, a line
--    goes into its chat: club_messages.kind 'joined' or 'left'. Nobody can
--    write such a line by hand and it sends no push. Its body is a plain
--    sentence, so app versions that know nothing of kinds show it as a
--    message from that reader.
--
-- Old app versions call create_club with six arguments: the seventh has a
-- default, so they still found invite-only clubs. Safe to run twice.

-- ── 1. The columns ──────────────────────────────────────────────────────────
alter table public.clubs add column if not exists is_public boolean not null default false;

alter table public.club_messages add column if not exists kind text not null default 'message';
alter table public.club_messages drop constraint if exists club_messages_kind_known;
alter table public.club_messages add constraint club_messages_kind_known
  check (kind in ('message', 'joined', 'left'));

-- Members write messages only; the joined and left lines come from the database.
drop policy if exists "Members write in the chat" on public.club_messages;
create policy "Members write in the chat"
  on public.club_messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and kind = 'message'
    and (select public.is_club_member(club_id))
    and (
      club_book_id is null
      or exists (select 1 from public.club_books b where b.id = club_book_id and b.club_id = club_messages.club_id)
    )
  );

drop policy if exists "Readers take back their own messages" on public.club_messages;
create policy "Readers take back their own messages"
  on public.club_messages for delete to authenticated
  using (user_id = (select auth.uid()) and kind = 'message');

-- ── 2. Founding a club, open or not ─────────────────────────────────────────
drop function if exists public.create_club(text, text, text, text, date, int);
drop function if exists public.create_club(text, text, text, text, date, int, boolean);
create function public.create_club(
  name text, about text, color text, book text, ends date, seats int default 30, open boolean default false)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  made uuid;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  insert into public.clubs (name, about, color, owner, max_members, is_public)
  values (trim(create_club.name), coalesce(trim(create_club.about), ''), create_club.color, me,
    coalesce(create_club.seats, 30), coalesce(create_club.open, false))
  returning id into made;
  insert into public.club_members (club_id, user_id, role) values (made, me, 'owner');
  insert into public.club_books (club_id, book_id, ends_on) values (made, book, ends);
  return made;
end;
$$;

-- ── 3. The open clubs a reader can join ─────────────────────────────────────
-- Busiest first: the clubs with the latest chat, then the newest.
create or replace function public.open_clubs()
returns table (id uuid, name text, about text, book_id text, ends_on date, members int, seats int)
language sql
security definer set search_path = ''
stable
as $$
  select c.id, c.name, c.about, b.book_id, b.ends_on,
    (select count(*)::int from public.club_members m where m.club_id = c.id),
    c.max_members
  from public.clubs c
  left join public.club_books b on b.club_id = c.id and b.status = 'current'
  where c.is_public
    and (select auth.uid()) is not null
    and not exists (select 1 from public.club_members m where m.club_id = c.id and m.user_id = (select auth.uid()))
    and (select count(*) from public.club_members m where m.club_id = c.id) < c.max_members
    and not private.blocked_between(c.owner)
    and not public.is_admin_account(c.owner)
  order by greatest(
    c.created_at,
    (select max(x.created_at) from public.club_messages x where x.club_id = c.id)
  ) desc
  limit 50;
$$;

-- Joins an open club without its code.
create or replace function public.join_open_club(club uuid)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  found public.clubs;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  -- Two readers joining at once must not both take the last seat.
  select * into found from public.clubs c where c.id = join_open_club.club for update;
  if found.id is null or not found.is_public
     or private.blocked_between(found.owner) or public.is_admin_account(found.owner) then
    raise exception 'No open club like this' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.club_members where club_id = found.id and user_id = me) then
    return found.id;
  end if;
  if (select count(*) from public.club_members where club_id = found.id) >= found.max_members then
    raise exception 'The club is full' using errcode = 'P0001';
  end if;
  insert into public.club_members (club_id, user_id) values (found.id, me);
  return found.id;
end;
$$;

revoke execute on function
  public.create_club(text, text, text, text, date, int, boolean), public.open_clubs(), public.join_open_club(uuid)
from public, anon;
grant execute on function
  public.create_club(text, text, text, text, date, int, boolean), public.open_clubs(), public.join_open_club(uuid)
to authenticated;

-- ── 4. Joined and left, in the chat ─────────────────────────────────────────
-- The owner's own seat, taken when the club is founded, needs no line.
create or replace function private.club_member_joined() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'owner' then
    return new;
  end if;
  insert into public.club_messages (club_id, user_id, kind, body)
  values (new.club_id, new.user_id, 'joined', 'Kulübe katıldı');
  return new;
end;
$$;

-- Not when the club itself is closed, nor when the reader's account goes:
-- then there is nobody left to read the line, or nobody to write it.
create or replace function private.club_member_left() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner'
     or not exists (select 1 from public.clubs where id = old.club_id)
     or not exists (select 1 from auth.users where id = old.user_id) then
    return old;
  end if;
  insert into public.club_messages (club_id, user_id, kind, body)
  values (old.club_id, old.user_id, 'left', 'Kulüpten ayrıldı');
  return old;
end;
$$;

drop trigger if exists club_member_joined on public.club_members;
create trigger club_member_joined
  after insert on public.club_members
  for each row execute function private.club_member_joined();

drop trigger if exists club_member_left on public.club_members;
create trigger club_member_left
  after delete on public.club_members
  for each row execute function private.club_member_left();

-- ── 5. No push for those lines ──────────────────────────────────────────────
-- As in the push migration, with only the first check added.
create or replace function private.push_club_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  club_name text;
  member uuid;
begin
  if new.kind <> 'message' then
    return new;
  end if;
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

notify pgrst, 'reload schema';
