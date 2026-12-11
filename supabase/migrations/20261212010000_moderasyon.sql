-- Moderasyon (App Store 1.2; denetim 2026-12-11: P1-1, P1-2, P1-3, P2-3, P2-10).
-- TASLAK: push'tan hemen önce supabase/migrations/20261212010000_moderasyon.sql
-- olarak taşınır, kulup_ve_katalog_guvenligi'nden SONRA. Push'u kullanıcı
-- çalıştırır. Uygulamanın yeni sürümü (şikâyet türleri, yönetici düğmeleri)
-- bu migration'dan sonra yayımlanmalı; eski sürümler etkilenmez (yalnızca
-- askıya alınan bir hesap yazamaz ve onun içerikleri gizlenir).
--
-- 1. Askıya alma: yönetici bir hesabı askıya alır. Askıdaki hesap gönderi,
--    yorum, beğeni, post-it, kulüp mesajı ve notu, kulüp, meydan okuma, açık
--    liste, paylaşılan not yazamaz, kimseyi takip edemez, kulübe katılamaz,
--    profilinin herkese açık yazılarını değiştiremez. Yazdıkları başkalarına
--    gösterilmez (kendisi görmeye devam eder). Hepsi sunucuda: tetikleyici ve
--    restrictive politika. Giriş yapmayı engellemez; tamamen kapatmak için
--    Supabase Auth'ta ban ayrıca elle yapılır (docs/app-store-denetimi-*.md).
-- 2. Profil yazılarını temizleme: yönetici adı, tanıtımı, şehri ve istenirse
--    kullanıcı adını boşaltır. Profil şikâyetinde "Kaldır" da bunu yapar.
-- 3. Yeni şikâyet türleri: kulüp (adı ve tanıtımı) ve kulüp notu. Şikâyet eden
--    yalnızca görebildiği bir kulübü ya da notu şikâyet edebilir. Şikâyet eden
--    kişi kopyalanan metni (excerpt) artık okuyamaz: engellendiği ya da
--    çıktığı bir yerdeki metni şikâyet yoluyla okuyamasın.
-- 4. Yeni şikâyet yöneticilere bildirim olarak gider (push kuyruğu; her
--    yöneticiye en çok üç dakikada bir).
-- 5. Engel boşlukları: kulüp notları, gönderi beğenileri, takip listeleri,
--    okuma listeleri, bir yoruma yanıt.
--
-- Idempotent: iki kez çalıştırılabilir.

-- ── 1. Askıya alma ──────────────────────────────────────────────────────────
-- Ayrı tablo: profiles satırını okur kendisi güncelleyebildiği için askı orada
-- tutulsaydı okur kendi askısını kaldırabilirdi.
create table if not exists public.suspensions (
  user_id uuid primary key references auth.users on delete cascade,
  reason text not null default '' check (char_length(reason) <= 200),
  suspended_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);
alter table public.suspensions enable row level security;
revoke all on public.suspensions from anon, authenticated;
grant select on public.suspensions to authenticated;

-- Okur yalnızca kendi askısını görür (uygulama ona neden yazamadığını söylesin).
drop policy if exists "Readers see their own suspension" on public.suspensions;
create policy "Readers see their own suspension"
  on public.suspensions for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function private.is_suspended(reader uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select reader is not null and exists (select 1 from public.suspensions s where s.user_id = reader);
$$;

-- Başka biri ve askıda. Politikalarda alt sorgu yerine bu kullanılır: yorum
-- yanıtı kuralı comments'i kendi içinde sorguladığı için politikadaki bir alt
-- sorgu Postgres'te "infinite recursion" verir.
create or replace function private.suspended_other(reader uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select reader is distinct from auth.uid() and private.is_suspended(reader);
$$;

-- Askıdaki okur başkalarının göreceği bir şey yazamaz. Satırın sahibine değil
-- oturum açana bakılır: okurun adına çalışan fonksiyonlar (kulüp kurmak,
-- katılmak) da böylece kapanır. Veritabanının kendi yazdığı satırlar (kulüpten
-- çıkınca "ayrıldı" satırı), yöneticinin işleri ve okurun kendine ait
-- olanlar (rafı, paylaşmadığı notları, gizli listeleri) etkilenmez.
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
  foreach t in array array[
    'posts', 'comments', 'comment_likes', 'post_likes', 'postits', 'club_messages', 'club_notes',
    'clubs', 'club_members', 'challenges', 'challenge_members', 'follows', 'lists', 'notes'
  ] loop
    execute format('drop trigger if exists refuse_suspended on public.%I', t);
    execute format(
      'create trigger refuse_suspended before insert or update on public.%I
         for each row execute function private.refuse_suspended()', t);
  end loop;
end;
$$;

-- Profilde yalnızca başkalarının gördüğü yazılar kapanır; hedef, dil ve
-- bildirim ayarları değişebilir.
create or replace function private.refuse_suspended_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Tetikleyici SECURITY DEFINER olduğu için current_user'a bakılmaz; oturum
  -- açanın kim olduğu yeter (yönetici ve servis askıda değildir).
  if private.is_suspended((select auth.uid()))
     and (new.name, new.handle, new.bio, new.city, new.avatar_path, new.bookplate)
         is distinct from (old.name, old.handle, old.bio, old.city, old.avatar_path, old.bookplate) then
    raise exception 'Account suspended' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists refuse_suspended on public.profiles;
create trigger refuse_suspended before update on public.profiles
  for each row execute function private.refuse_suspended_profile();

-- Askıdakinin yazdıkları başkalarına görünmez.
drop policy if exists "Not from a suspended account" on public.posts;
create policy "Not from a suspended account"
  on public.posts as restrictive for select to authenticated
  using (not private.suspended_other(user_id));
drop policy if exists "Not from a suspended account" on public.comments;
create policy "Not from a suspended account"
  on public.comments as restrictive for select to authenticated
  using (not private.suspended_other(user_id));
drop policy if exists "Not from a suspended account" on public.postits;
create policy "Not from a suspended account"
  on public.postits as restrictive for select to authenticated
  using (not private.suspended_other(from_user));
drop policy if exists "Not from a suspended account" on public.club_messages;
create policy "Not from a suspended account"
  on public.club_messages as restrictive for select to authenticated
  using (not private.suspended_other(user_id));
drop policy if exists "Not from a suspended account" on public.club_notes;
create policy "Not from a suspended account"
  on public.club_notes as restrictive for select to authenticated
  using (not private.suspended_other(user_id));
drop policy if exists "Not from a suspended account" on public.notes;
create policy "Not from a suspended account"
  on public.notes as restrictive for select to authenticated
  using (not private.suspended_other(user_id));
drop policy if exists "Not from a suspended account" on public.lists;
create policy "Not from a suspended account"
  on public.lists as restrictive for select to authenticated
  using (not private.suspended_other(owner));
drop policy if exists "Not from a suspended account" on public.planners;
create policy "Not from a suspended account"
  on public.planners as restrictive for select to authenticated
  using (not private.suspended_other(user_id));

-- Yönetici: askıya al. Yönetici hesapları ve kendisi askıya alınamaz.
create or replace function public.admin_suspend(reader uuid, reason text default '')
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_admin())
     or reader is null
     or reader = (select auth.uid())
     or public.is_admin_account(reader)
     or not exists (select 1 from auth.users u where u.id = reader) then
    return false;
  end if;
  insert into public.suspensions (user_id, reason, suspended_by)
  values (reader, left(trim(coalesce(reason, '')), 200), (select auth.uid()))
  on conflict (user_id) do update set reason = excluded.reason, suspended_by = excluded.suspended_by, created_at = now();
  return true;
end;
$$;

create or replace function public.admin_unsuspend(reader uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_admin()) then return false; end if;
  delete from public.suspensions where user_id = reader;
  return found;
end;
$$;

-- Askıdaki hesaplar, yönetici ekranı için.
create or replace function public.admin_suspended()
returns table (user_id uuid, reason text, created_at timestamptz)
language sql security definer set search_path = '' stable as $$
  select s.user_id, s.reason, s.created_at from public.suspensions s
  where (select public.is_admin())
  order by s.created_at desc;
$$;

revoke execute on function public.admin_suspend(uuid, text), public.admin_unsuspend(uuid), public.admin_suspended() from public, anon;
grant execute on function public.admin_suspend(uuid, text), public.admin_unsuspend(uuid), public.admin_suspended() to authenticated;

-- ── 2. Profil yazılarını temizleme ──────────────────────────────────────────
-- Ad, tanıtım ve şehir boşalır; `handle_too` ile kullanıcı adı da (okur
-- sonra yenisini seçer). Fotoğraf ayrıca admin_remove_avatar ile kalkar.
create or replace function public.admin_clear_profile(reader uuid, handle_too boolean default false)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not (select public.is_admin()) then return false; end if;
  update public.profiles
  set name = '', bio = '', city = '', handle = case when handle_too then null else handle end
  where id = reader;
  return found;
end;
$$;
revoke execute on function public.admin_clear_profile(uuid, boolean) from public, anon;
grant execute on function public.admin_clear_profile(uuid, boolean) to authenticated;

-- ── 3. Şikâyet: yeni türler, görünürlük ve kopyanın gizliliği ───────────────
alter table public.reports drop constraint if exists reports_kind_check;
alter table public.reports add constraint reports_kind_check
  check (kind in ('post', 'comment', 'postit', 'club_message', 'profile', 'club', 'club_note'));

-- Şikâyet eden kopyayı ve kimin hakkında olduğunu okuyamaz; yalnızca kendi
-- şikâyetinin ne olduğunu ve durumunu görür.
revoke select on public.reports from authenticated;
grant select (id, reporter, kind, target_id, reason, details, status, created_at, resolved_at)
  on public.reports to authenticated;

create or replace function private.report_fill() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports
      where reporter = new.reporter and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Too many reports today' using errcode = 'P0001';
  end if;
  if new.kind = 'post' then
    select user_id, left(body, 500) into new.reported, new.excerpt from public.posts where id = new.target_id;
  elsif new.kind = 'comment' then
    select user_id, left(body, 500) into new.reported, new.excerpt from public.comments where id = new.target_id;
  elsif new.kind = 'postit' then
    select from_user, left(body, 500) into new.reported, new.excerpt from public.postits where id = new.target_id;
  elsif new.kind = 'club_message' then
    select user_id, left(body, 500) into new.reported, new.excerpt from public.club_messages where id = new.target_id;
  elsif new.kind = 'profile' then
    select id, left(coalesce(name, '') || ' @' || coalesce(handle, '') || ' · ' || coalesce(bio, '') || ' · ' || coalesce(city, ''), 500)
      into new.reported, new.excerpt
    from public.profiles where id = new.target_id;
  elsif new.kind = 'club' then
    -- Üyesi olduğu ya da açık bir kulüp.
    select c.owner, left(c.name || ' — ' || c.about, 500) into new.reported, new.excerpt
    from public.clubs c
    where c.id = new.target_id
      and (c.is_public or exists (select 1 from public.club_members m where m.club_id = c.id and m.user_id = new.reporter));
  elsif new.kind = 'club_note' then
    -- Yalnızca üyesi olduğu kulübün notu.
    select n.user_id, left(n.body, 500) into new.reported, new.excerpt
    from public.club_notes n
    join public.club_books b on b.id = n.club_book_id
    where n.id = new.target_id
      and exists (select 1 from public.club_members m where m.club_id = b.club_id and m.user_id = new.reporter);
  end if;
  if new.reported is null then
    raise exception 'Nothing to report' using errcode = 'P0002';
  end if;
  if new.reported = new.reporter then
    raise exception 'Cannot report yourself' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

-- Sonuçlandırma. "Kaldır": içerik silinir; kulüp notu silinir; kulübün adı ve
-- tanıtımı silinir ve kulüp keşiften çıkar (üyeleri ve sohbeti kalır); profilin
-- yazıları temizlenir (fotoğraf ayrıca).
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
      update public.clubs set name = 'Kulüp', about = '', is_public = false where id = r.target_id;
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

-- ── 4. Yöneticiye bildirim ──────────────────────────────────────────────────
alter table public.push_outbox drop constraint if exists push_outbox_kind_check;
alter table public.push_outbox add constraint push_outbox_kind_check
  check (kind in ('invite', 'joined', 'chat', 'postit', 'note', 'room', 'reply', 'report'));

insert into private.phrases (key, language, template) values
  ('report_title', 'tr', 'Yeni şikâyet'),
  ('report_title', 'en', 'New report'),
  ('report_body', 'tr', 'Bir %1$s şikâyet edildi. Yönetici ekranındaki Şikâyetler sekmesine bak.'),
  ('report_body', 'en', 'A %1$s was reported. Open the Reports tab on the admin screen.'),
  ('report_kind_post', 'tr', 'gönderi'), ('report_kind_post', 'en', 'post'),
  ('report_kind_comment', 'tr', 'yorum'), ('report_kind_comment', 'en', 'comment'),
  ('report_kind_postit', 'tr', 'post-it'), ('report_kind_postit', 'en', 'post-it'),
  ('report_kind_club_message', 'tr', 'kulüp mesajı'), ('report_kind_club_message', 'en', 'club message'),
  ('report_kind_profile', 'tr', 'profil'), ('report_kind_profile', 'en', 'profile'),
  ('report_kind_club', 'tr', 'kulüp'), ('report_kind_club', 'en', 'club'),
  ('report_kind_club_note', 'tr', 'kulüp notu'), ('report_kind_club_note', 'en', 'club note')
on conflict (key, language) do update set template = excluded.template;

-- Telefonu kayıtlı her yöneticiye; şikâyet edenin adı yazmaz. Bildirim
-- ayarlarına bakılmaz (yöneticinin işi), üç dakikada en çok bir tane.
create or replace function private.push_new_report() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a uuid;
begin
  for a in
    select ad.user_id from public.admins ad
    where ad.user_id <> new.reporter
      and exists (select 1 from public.push_tokens t where t.user_id = ad.user_id)
      and not exists (
        select 1 from public.push_outbox o
        where o.recipient = ad.user_id and o.thread = 'reports' and o.created_at > now() - interval '3 minutes')
  loop
    insert into public.push_outbox (recipient, kind, title, body, path, thread)
    values (
      a, 'report',
      left(private.phrase(a, 'report_title'), 80),
      left(private.phrase(a, 'report_body', private.phrase(a, 'report_kind_' || new.kind)), 160),
      '/admin', 'reports');
  end loop;
  return null;
end;
$$;
drop trigger if exists reports_push_admins on public.reports;
create trigger reports_push_admins after insert on public.reports
  for each row execute function private.push_new_report();

-- ── 5. Engel boşlukları ─────────────────────────────────────────────────────
drop policy if exists "Not across a block" on public.club_notes;
create policy "Not across a block"
  on public.club_notes as restrictive for select to authenticated
  using (user_id = (select auth.uid()) or not private.blocked_between(user_id));

drop policy if exists "Not across a block" on public.post_likes;
create policy "Not across a block"
  on public.post_likes as restrictive for select to authenticated
  using (user_id = (select auth.uid()) or not private.blocked_between(user_id));
drop policy if exists "Not on a post across a block" on public.post_likes;
create policy "Not on a post across a block"
  on public.post_likes as restrictive for insert to authenticated
  with check (not private.blocked_with_post_owner(post_id));

-- Takip listelerinde engellenen ya da engelleyen görünmez (kendi satırları hariç).
drop policy if exists "Not across a block (seeing)" on public.follows;
create policy "Not across a block (seeing)"
  on public.follows as restrictive for select to authenticated
  using (
    follower = (select auth.uid()) or followee = (select auth.uid())
    or (not private.blocked_between(follower) and not private.blocked_between(followee)));

drop policy if exists "Not across a block" on public.lists;
create policy "Not across a block"
  on public.lists as restrictive for select to authenticated
  using (owner = (select auth.uid()) or not private.blocked_between(owner));
drop policy if exists "Not across a block" on public.list_items;
create policy "Not across a block"
  on public.list_items as restrictive for select to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id));

-- Bir yoruma yanıt: yorumu yazanla aralarında engel varsa yazılamaz.
create or replace function private.blocked_with_comment_writer(comment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select comment is not null and private.blocked_between((select c.user_id from public.comments c where c.id = comment));
$$;
drop policy if exists "Not in reply across a block" on public.comments;
create policy "Not in reply across a block"
  on public.comments as restrictive for insert to authenticated
  with check (not private.blocked_with_comment_writer(parent_id));
