-- Moderasyon eki (inceleme, 2026-12-11: P1-3, P1-4, P2-11, P2-14).
-- TASLAK: push'tan hemen önce supabase/migrations/20261212020000_moderasyon_ek.sql
-- olarak taşınır, moderasyon.sql'den (20261212010000) SONRA. Push'u kullanıcı
-- çalıştırır. Sıranın tamamı kulup_sahibi_onarimi.sql'in başında.
--
-- 1. Askıdaki okurun kalan yolları kapanır:
--    - elle eklenen kitap (katalog herkese açık), meydan okumaya davet ve
--      kitap işaretleme, okuma odasına oturma ya da yer değiştirme;
--    - rafı, raf düzeni, beğenileri, meydan okuma kitapları ve odadaki yeri
--      başkalarına görünmez;
--    - açık kulüp listesi, açık kulübe katılma ve kilitli not işaretleri
--      (yetkili çalışan fonksiyonlar, politikaları atlar) askıdakini dışarıda
--      bırakır.
--    Odadan kalkmak, kulüpten ayrılmak, kendi rafını kullanmak açık kalır.
-- 2. Şikâyetle kaldırılan kulüp kaldırılmış kalır: `moderated_at` dolu bir
--    kulübün adını, tanıtımını sahibi değiştiremez, kulübü yeniden açamaz.
--    Yedek ad okurun dilinde. Yönetici admin_restore_club ile geri alabilir.
-- 3. Ev işi: moderasyon.sql'deki private fonksiyonlardan genel çalıştırma
--    hakkı alınır (şema zaten API'ye kapalı) ve profil tetikleyicisi okuma
--    odası avatarını da izler.
-- İki kez uygulanabilir.

-- Şikâyetle kaldırılan kulüp (bölüm 2); aşağıdaki fonksiyonlar da okur.
alter table public.clubs add column if not exists moderated_at timestamptz;

-- ── 1a. Yazma: tetikleyici genişler ─────────────────────────────────────────
create or replace function private.refuse_suspended() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Alanlar yalnızca kendi tablolarında okunur: plpgsql "and"i kısa devre etmez.
  if tg_table_name = 'club_messages' then
    if new.kind <> 'message' then return new; end if;
  elsif tg_table_name = 'notes' then
    if not new.shared then return new; end if;
  elsif tg_table_name = 'lists' then
    if new.visibility = 'private' then return new; end if;
  elsif tg_table_name = 'books' then
    -- Aramadan gelen kitapları book-search yazar, kaynaktan okuyarak; okurun
    -- kendi yazdığı yalnızca elle eklenenlerdir.
    if new.id ~ '^(isbn|gb|ol)-' then return new; end if;
  elsif tg_table_name = 'room_sessions' then
    -- Kalkmak, ara vermek, "hâlâ okuyorum" demek serbest; oturmak ve yer
    -- değiştirmek değil.
    if tg_op = 'UPDATE' then
      if new.seat = old.seat and new.club_id = old.club_id then return new; end if;
    end if;
  end if;
  if private.is_suspended((select auth.uid())) then
    raise exception 'Account suspended' using errcode = '42501';
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['books', 'challenge_invites', 'challenge_books', 'room_sessions'] loop
    execute format('drop trigger if exists refuse_suspended on public.%I', t);
    execute format(
      'create trigger refuse_suspended before insert or update on public.%I
         for each row execute function private.refuse_suspended()', t);
  end loop;
end;
$$;

-- Profil: okuma odası avatarı da başkalarına görünür.
create or replace function private.refuse_suspended_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_suspended((select auth.uid()))
     and (new.name, new.handle, new.bio, new.city, new.avatar_path, new.bookplate, new.avatar)
         is distinct from (old.name, old.handle, old.bio, old.city, old.avatar_path, old.bookplate, old.avatar) then
    raise exception 'Account suspended' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ── 1b. Görünürlük: askıdakinin kalanları gizlenir ──────────────────────────
do $$
declare t text;
begin
  foreach t in array array['user_books', 'shelf_layouts', 'post_likes', 'comment_likes', 'challenge_books', 'room_sessions'] loop
    execute format('drop policy if exists "Not from a suspended account" on public.%I', t);
    execute format(
      'create policy "Not from a suspended account" on public.%I as restrictive for select to authenticated
         using (not private.suspended_other(user_id))', t);
  end loop;
end;
$$;

-- ── 1c. Politikaları atlayan fonksiyonlar ───────────────────────────────────
-- 20261211000000_acik_kulupler.sql'deki gibi, askıdaki ya da kaldırılmış
-- kulüpler dışarıda.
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
    and c.moderated_at is null
    and (select auth.uid()) is not null
    and not exists (select 1 from public.club_members m where m.club_id = c.id and m.user_id = (select auth.uid()))
    and (select count(*) from public.club_members m where m.club_id = c.id) < c.max_members
    and not private.blocked_between(c.owner)
    and not public.is_admin_account(c.owner)
    and not private.is_suspended(c.owner)
  order by greatest(
    c.created_at,
    (select max(x.created_at) from public.club_messages x where x.club_id = c.id)
  ) desc
  limit 50;
$$;

-- 20261211050000_kulup_limiti.sql'deki gibi, bir koşul fazlası ile.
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
  if found.id is null or not found.is_public or found.moderated_at is not null
     or private.blocked_between(found.owner) or public.is_admin_account(found.owner)
     or private.is_suspended(found.owner) then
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

-- 20261204000000_privacy_groundwork.sql'deki gibi.
create or replace function public.locked_note_markers(book text)
returns table (user_id uuid, page int)
language sql stable security definer set search_path = '' as $$
  select n.user_id, n.page from public.notes n
  where n.book_id = book and n.shared and n.user_id <> (select auth.uid())
    and private.is_friend(n.user_id) and not private.reached_page(n.book_id, n.page)
    and not private.is_suspended(n.user_id);
$$;

-- ── 2. Kaldırılan kulüp kaldırılmış kalır ───────────────────────────────────
create or replace function private.keep_moderated_club() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Veritabanının kendisi (servis, migration) ve yönetici serbest.
  if old.moderated_at is null or (select auth.uid()) is null or (select public.is_admin()) then
    return new;
  end if;
  if new.name is distinct from old.name or new.about is distinct from old.about
     or (new.is_public and not old.is_public) or new.moderated_at is distinct from old.moderated_at then
    raise exception 'Club moderated' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists keep_moderated on public.clubs;
create trigger keep_moderated before update on public.clubs
  for each row execute function private.keep_moderated_club();

insert into private.phrases (key, language, template) values
  ('club_removed_name', 'tr', 'Kulüp'),
  ('club_removed_name', 'en', 'Book club')
on conflict (key, language) do update set template = excluded.template;

-- moderasyon.sql'deki gibi; yalnızca kulüp dalı değişti.
create or replace function public.admin_resolve_report(report uuid, action text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not (select public.is_admin()) or action not in ('remove', 'dismiss') then
    return false;
  end if;
  select * into r from public.reports where id = report;
  if not found then return false; end if;
  if action = 'remove' then
    if r.kind = 'post' then delete from public.posts where id = r.target_id;
    elsif r.kind = 'comment' then delete from public.comments where id = r.target_id;
    elsif r.kind = 'postit' then delete from public.postits where id = r.target_id;
    elsif r.kind = 'club_message' then delete from public.club_messages where id = r.target_id;
    elsif r.kind = 'club_note' then delete from public.club_notes where id = r.target_id;
    elsif r.kind = 'club' then
      update public.clubs c
      set name = private.phrase(c.owner, 'club_removed_name'), about = '', is_public = false, moderated_at = now()
      where c.id = r.target_id;
    elsif r.kind = 'profile' then
      update public.profiles set name = '', bio = '', city = '' where id = r.target_id;
    end if;
  end if;
  update public.reports
  set status = case when action = 'remove' then 'removed' else 'dismissed' end, resolved_at = now()
  where kind = r.kind and target_id = r.target_id and status = 'open';
  return true;
end;
$$;

-- Yanlışlıkla kaldırılan bir kulübü serbest bırakır. Adı ve tanıtımı geri
-- gelmez (eskisi şikâyetin alıntısında durur); sahibi yeniden yazabilir.
create or replace function public.admin_restore_club(club uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_admin()) then return false; end if;
  update public.clubs set moderated_at = null where id = club and moderated_at is not null;
  return found;
end;
$$;

revoke execute on function public.admin_resolve_report(uuid, text), public.admin_restore_club(uuid) from public, anon;
grant execute on function public.admin_resolve_report(uuid, text), public.admin_restore_club(uuid) to authenticated;

-- ── 3. Ev işi: private fonksiyonlarda genel çalıştırma hakkı ────────────────
revoke execute on function
  private.is_suspended(uuid), private.suspended_other(uuid), private.refuse_suspended(),
  private.refuse_suspended_profile(), private.report_fill(), private.push_new_report(),
  private.blocked_with_comment_writer(uuid), private.keep_moderated_club()
from public, anon;
-- Politikaların çağırdıkları, okuyan rolün hakkıyla çalışır (önceki
-- migration'lardaki private.can_see_list gibi).
grant execute on function
  private.is_suspended(uuid), private.suspended_other(uuid), private.blocked_with_comment_writer(uuid)
to authenticated;
