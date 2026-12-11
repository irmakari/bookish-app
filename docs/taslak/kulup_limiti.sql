-- Kulüp limiti: bir okur en fazla 2 kulüp kurar ve kendi kurmadığı en fazla 5
-- kulübe katılır (yani en fazla 7 kulüpte olur). Olacağı yer:
-- supabase/migrations/20261211050000_kulup_limiti.sql
--
-- Arşiv yok: yer açmak için kulüpten çıkılır ya da kurduğu kulüp silinir.
-- Limitin üstünde olan kimse kulübünden çıkarılmaz; sınır yalnızca yeni kulüp
-- kurmayı ve yeni kulübe katılmayı durdurur. Zaten üyesi olduğu kulübün
-- kodunu yeniden girmek eskisi gibi kulübü açar. Idempotent.

-- Okurun bir kulüp daha kurup kuramayacağı ya da bir kulübe daha katılıp
-- katılamayacağı. Aynı anda iki istek gelirse ikisi de son yeri almasın diye
-- okur başına sıraya girer (işlem bitince kilit kalkar).
create or replace function private.check_club_room(me uuid, founding boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('club_room:' || me::text, 0));
  if founding then
    if (select count(*) from public.clubs where owner = me) >= 2 then
      raise exception 'Too many clubs founded' using errcode = 'P0001';
    end if;
  elsif (select count(*) from public.club_members m join public.clubs c on c.id = m.club_id
         where m.user_id = me and c.owner <> me) >= 5 then
    raise exception 'Too many clubs joined' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function private.check_club_room(uuid, boolean) from public, anon, authenticated;

-- ── Kurma ───────────────────────────────────────────────────────────────────
-- 20261211000000_acik_kulupler.sql'deki gövdenin aynısı, başına limit eklendi.
create or replace function public.create_club(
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
  perform private.check_club_room(me, true);
  insert into public.clubs (name, about, color, owner, max_members, is_public)
  values (trim(create_club.name), coalesce(trim(create_club.about), ''), create_club.color, me,
    coalesce(create_club.seats, 30), coalesce(create_club.open, false))
  returning id into made;
  insert into public.club_members (club_id, user_id, role) values (made, me, 'owner');
  insert into public.club_books (club_id, book_id, ends_on) values (made, book, ends);
  return made;
end;
$$;

-- ── Davet koduyla katılma ───────────────────────────────────────────────────
-- 20261207050000_kulup_uye_siniri.sql'deki gövdenin aynısı, limit eklendi.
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
  perform private.check_club_room(me, false);
  -- Two readers joining at once must not both take the last seat.
  perform 1 from public.clubs where id = found for update;
  if (select count(*) from public.club_members where club_id = found) >= coalesce(seats, 30) then
    raise exception 'The club is full' using errcode = 'P0001';
  end if;
  insert into public.club_members (club_id, user_id) values (found, me);
  return found;
end;
$$;

-- ── Açık kulübe katılma ─────────────────────────────────────────────────────
-- 20261211000000_acik_kulupler.sql'deki gövdenin aynısı, limit eklendi.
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
  perform private.check_club_room(me, false);
  if (select count(*) from public.club_members where club_id = found.id) >= found.max_members then
    raise exception 'The club is full' using errcode = 'P0001';
  end if;
  insert into public.club_members (club_id, user_id) values (found.id, me);
  return found.id;
end;
$$;

-- ── Ölçüm: kulüp sınırına takılma ───────────────────────────────────────────
-- olcum.sql'deki olay listesine 'club_limit' eklenir; track() aynı, yalnızca
-- listesi uzadı.
alter table public.events drop constraint if exists events_name_check;
alter table public.events add constraint events_name_check
  check (name in ('shelf_full', 'shelf_swap', 'postit_limit', 'decor_limit', 'club_limit'));

create or replace function public.track(event text, details jsonb default '{}')
returns void
language plpgsql
security definer set search_path = ''
volatile
as $$
declare me uuid := (select auth.uid());
begin
  if me is null
     or event not in ('shelf_full', 'shelf_swap', 'postit_limit', 'decor_limit', 'club_limit')
     or details is null or jsonb_typeof(details) <> 'object' or pg_column_size(details) > 500 then
    return;
  end if;
  if (select count(*) from public.events where user_id = me and at > now() - interval '1 hour') >= 60 then
    return;
  end if;
  insert into public.events (user_id, name, props) values (me, event, details);
end;
$$;
