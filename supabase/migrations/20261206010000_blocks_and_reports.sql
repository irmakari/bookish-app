-- Engelleme ve şikâyet (App Store 1.2: kullanıcı içeriği olan uygulamalarda şart).
-- TASLAK: push'tan hemen önce supabase/migrations/20261206010000_blocks_and_reports.sql
-- olarak taşınır. Push'u kullanıcı çalıştırır. M2'den bağımsızdır; önce ya da sonra
-- uygulanabilir.
--
-- Bir okur birini engellediğinde:
--   - aralarındaki takip iki yönde de silinir, yeniden takip edilemez (arkadaşlık
--     karşılıklı takipten geldiği için arkadaşlık da biter: notlar, post-it kapanır);
--   - birbirlerinin gönderilerini, yorumlarını, post-it'lerini, notlarını, rafını
--     ve kulüp sohbetindeki mesajlarını görmezler;
--   - birbirlerinin gönderisine yorum yazamaz, post-it bırakamazlar.
-- Profil adı ve fotoğrafı görünmeye devam eder (kulüp üye listesi gibi yerler için).
--
-- Görünmezlik "restrictive" politikalarla eklenir: var olan politikalara (M2'ninkiler
-- dahil) dokunmaz, onlara ek bir şart olarak bağlanır. Eski uygulama sürümlerinde de
-- yalnızca bir şeyler gizlenir; hiçbir şey açılmaz.
--
-- Yeniden çalıştırılabilir: her nesne önce "if exists" ile silinir.

-- ── Engellemeler ──────────────────────────────────────────────────────────────
create table if not exists public.blocks (
  blocker uuid not null default auth.uid() references auth.users on delete cascade,
  blocked uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);
create index if not exists blocks_blocked on public.blocks (blocked, blocker);

alter table public.blocks enable row level security;

drop policy if exists "Readers see whom they blocked" on public.blocks;
create policy "Readers see whom they blocked"
  on public.blocks for select to authenticated using (blocker = (select auth.uid()));
drop policy if exists "Readers block" on public.blocks;
create policy "Readers block"
  on public.blocks for insert to authenticated with check (blocker = (select auth.uid()));
drop policy if exists "Readers unblock" on public.blocks;
create policy "Readers unblock"
  on public.blocks for delete to authenticated using (blocker = (select auth.uid()));

-- Oturum açan okurla `other` arasında, hangi yönde olursa olsun, bir engel var mı?
create or replace function private.blocked_between(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other is not null and exists (
    select 1 from public.blocks
    where (blocker = (select auth.uid()) and blocked = other)
       or (blocker = other and blocked = (select auth.uid())));
$$;

-- Engel konunca aradaki takipler silinir.
create or replace function private.block_unfollows() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
  where (follower = new.blocker and followee = new.blocked)
     or (follower = new.blocked and followee = new.blocker);
  return new;
end;
$$;
drop trigger if exists blocks_unfollow on public.blocks;
create trigger blocks_unfollow after insert on public.blocks
  for each row execute function private.block_unfollows();

-- ── Engel varken görünmeyenler ve yapılamayanlar ─────────────────────────────
drop policy if exists "Not across a block" on public.follows;
create policy "Not across a block"
  on public.follows as restrictive for insert to authenticated
  with check (not private.blocked_between(followee));

drop policy if exists "Not across a block" on public.posts;
create policy "Not across a block"
  on public.posts as restrictive for select to authenticated
  using (not private.blocked_between(user_id));

drop policy if exists "Not across a block" on public.comments;
create policy "Not across a block"
  on public.comments as restrictive for select to authenticated
  using (not private.blocked_between(user_id));
-- Gönderinin sahibi, gönderiyi göremeyen biri için de bulunur (fonksiyon RLS'e takılmaz).
create or replace function private.blocked_with_post_owner(post uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.blocked_between((select p.user_id from public.posts p where p.id = post));
$$;
drop policy if exists "Not on a post across a block" on public.comments;
create policy "Not on a post across a block"
  on public.comments as restrictive for insert to authenticated
  with check (not private.blocked_with_post_owner(post_id));

drop policy if exists "Not across a block" on public.postits;
create policy "Not across a block"
  on public.postits as restrictive for select to authenticated
  using (not private.blocked_between(case when from_user = (select auth.uid()) then to_user else from_user end));
drop policy if exists "Not to someone across a block" on public.postits;
create policy "Not to someone across a block"
  on public.postits as restrictive for insert to authenticated
  with check (not private.blocked_between(to_user));

drop policy if exists "Not across a block" on public.notes;
create policy "Not across a block"
  on public.notes as restrictive for select to authenticated
  using (user_id = (select auth.uid()) or not private.blocked_between(user_id));

drop policy if exists "Not across a block" on public.user_books;
create policy "Not across a block"
  on public.user_books as restrictive for select to authenticated
  using (user_id = (select auth.uid()) or not private.blocked_between(user_id));

drop policy if exists "Not across a block" on public.shelf_layouts;
create policy "Not across a block"
  on public.shelf_layouts as restrictive for select to authenticated
  using (user_id = (select auth.uid()) or not private.blocked_between(user_id));

drop policy if exists "Not across a block" on public.club_messages;
create policy "Not across a block"
  on public.club_messages as restrictive for select to authenticated
  using (user_id = (select auth.uid()) or not private.blocked_between(user_id));

-- ── Şikâyetler ───────────────────────────────────────────────────────────────
-- Okur bir gönderiyi, yorumu, post-it'i, kulüp mesajını ya da bir profili
-- şikâyet eder. İçeriğin o anki metni ve sahibi sunucuda, içeriğin kendisinden
-- kopyalanır (istemci yazamaz), böylece içerik silinse de admin ne olduğunu görür.
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('post', 'comment', 'postit', 'club_message', 'profile')),
  target_id uuid not null,
  reason text not null check (reason in ('spam', 'harassment', 'inappropriate', 'other')),
  details text not null default '' check (char_length(details) <= 500),
  reported uuid references auth.users on delete set null,
  excerpt text not null default '',
  status text not null default 'open' check (status in ('open', 'removed', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists reports_open on public.reports (created_at) where status = 'open';
create index if not exists reports_reporter_recent on public.reports (reporter, created_at);

alter table public.reports enable row level security;

drop policy if exists "Readers see their own reports" on public.reports;
create policy "Readers see their own reports"
  on public.reports for select to authenticated using (reporter = (select auth.uid()));
drop policy if exists "Readers report" on public.reports;
create policy "Readers report"
  on public.reports for insert to authenticated
  with check (reporter = (select auth.uid()) and status = 'open' and resolved_at is null);
-- Güncelleme ve silme yok: şikâyeti yalnızca admin fonksiyonu sonuçlandırır.

-- Sahibi ve metni içeriğin kendisinden; günde en fazla 20 şikâyet.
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
    select id, left(coalesce(name, '') || ' @' || coalesce(handle, ''), 500) into new.reported, new.excerpt
    from public.profiles where id = new.target_id;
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
drop trigger if exists reports_fill on public.reports;
create trigger reports_fill before insert on public.reports
  for each row execute function private.report_fill();

-- ── Admin: açık şikâyetler ve sonuçlandırma ──────────────────────────────────
-- Admin olmayan çağırırsa hiçbir şey dönmez / hiçbir şey olmaz.
create or replace function public.admin_reports()
returns table (
  id uuid, kind text, target_id uuid, reason text, details text, excerpt text,
  reported uuid, reported_name text, reported_handle text,
  reporter_handle text, created_at timestamptz, reports_on_same int
)
language sql security definer set search_path = '' stable as $$
  select r.id, r.kind, r.target_id, r.reason, r.details, r.excerpt,
         r.reported, coalesce(p.name, ''), p.handle, q.handle, r.created_at,
         (select count(*)::int from public.reports s where s.kind = r.kind and s.target_id = r.target_id and s.status = 'open')
  from public.reports r
  left join public.profiles p on p.id = r.reported
  left join public.profiles q on q.id = r.reporter
  where r.status = 'open' and (select public.is_admin())
  order by r.created_at;
$$;

-- 'remove' içeriği siler (profil şikâyetinde hesap silinmez, yalnızca kapanır);
-- 'dismiss' içeriğe dokunmaz. Aynı içeriğe gelen bütün açık şikâyetler birlikte kapanır.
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
    end if;
  end if;
  update public.reports
  set status = case when action = 'remove' then 'removed' else 'dismissed' end, resolved_at = now()
  where kind = r.kind and target_id = r.target_id and status = 'open';
  return true;
end;
$$;

revoke execute on function public.admin_reports(), public.admin_resolve_report(uuid, text) from public, anon;
grant execute on function public.admin_reports(), public.admin_resolve_report(uuid, text) to authenticated;
