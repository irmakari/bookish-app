-- A club's own member limit, set by its owner: when it is founded, and later
-- from the club's page. Up to now every club held 30 readers; that stays
-- the most and the default.
--
-- Old app versions call create_club with five arguments: the sixth has a
-- default, so they still found clubs of 30. Safe to run twice.

alter table public.clubs add column if not exists max_members int not null default 30;
alter table public.clubs drop constraint if exists clubs_max_members_range;
alter table public.clubs add constraint clubs_max_members_range
  check (max_members between 2 and 30);

-- ── Founding a club, now with its limit ─────────────────────────────────────
drop function if exists public.create_club(text, text, text, text, date);
drop function if exists public.create_club(text, text, text, text, date, int);
create function public.create_club(name text, about text, color text, book text, ends date, seats int default 30)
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
  insert into public.clubs (name, about, color, owner, max_members)
  values (trim(create_club.name), coalesce(trim(create_club.about), ''), create_club.color, me,
    coalesce(create_club.seats, 30))
  returning id into made;
  insert into public.club_members (club_id, user_id, role) values (made, me, 'owner');
  insert into public.club_books (club_id, book_id, ends_on) values (made, book, ends);
  return made;
end;
$$;

-- ── What an invite shows: the limit too ─────────────────────────────────────
drop function if exists public.club_preview(text);
create function public.club_preview(code text)
returns table (id uuid, name text, about text, color text, book_id text, members int, joined boolean, seats int)
language sql
security definer set search_path = ''
stable
as $$
  select
    c.id, c.name, c.about, c.color,
    (select b.book_id from public.club_books b where b.club_id = c.id and b.status = 'current'),
    (select count(*)::int from public.club_members m where m.club_id = c.id),
    exists (select 1 from public.club_members m where m.club_id = c.id and m.user_id = (select auth.uid())),
    c.max_members
  from public.clubs c
  where c.invite_code = upper(trim(code));
$$;

-- ── Joining stops at the club's own limit ───────────────────────────────────
-- A limit lowered under the members a club already has sends nobody away:
-- it only keeps new readers out.
create or replace function public.join_club(code text)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  found uuid;
  seats int;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select c.id, c.max_members into found, seats from public.clubs c where c.invite_code = upper(trim(code));
  if found is null then
    raise exception 'No club with this code' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.club_members where club_id = found and user_id = me) then
    return found;
  end if;
  -- Two readers joining at once must not both take the last seat.
  perform 1 from public.clubs where id = found for update;
  if (select count(*) from public.club_members where club_id = found) >= coalesce(seats, 30) then
    raise exception 'The club is full' using errcode = 'P0001';
  end if;
  insert into public.club_members (club_id, user_id) values (found, me);
  return found;
end;
$$;

revoke execute on function
  public.create_club(text, text, text, text, date, int), public.club_preview(text), public.join_club(text)
from public, anon;

grant execute on function
  public.create_club(text, text, text, text, date, int), public.club_preview(text), public.join_club(text)
to authenticated;

notify pgrst, 'reload schema';
