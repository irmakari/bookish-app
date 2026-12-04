-- M1: Gizlilik için hazırlık ve güvenli sıkılaştırma (docs/rls-onerisi.md, bölüm 2).
-- Not, raf ve post-it GÖRÜNÜRLÜĞÜ DEĞİŞMEZ; o M2'dir. Bugünkü uygulama
-- sürümü bu migration'dan sonra aynı çalışır.
--
-- Migration tek bir işlem (transaction) içinde çalışır: bir adım hata verirse
-- hiçbiri uygulanmaz.

-- ── 0. Ön koşul: post-it kopyası olmamalı ────────────────────────────────────
-- Tekil indeks kopya varken kurulamaz. Kopyaları bu migration silmez;
-- varsa durur ve neden durduğunu söyler.
do $$
begin
  if exists (select 1 from public.postits group by from_user, to_user, book_id having count(*) > 1) then
    raise exception 'postits has duplicate (from_user, to_user, book_id) rows; resolve them before this migration'
      using errcode = 'P0001';
  end if;
end;
$$;

-- ── 1. Yeni sütunlar (fonksiyonlardan önce: SQL fonksiyonları kurulurken
--     gövdeleri denetlenir, sütun o anda var olmalı) ──────────────────────
-- Var olan notlar eski not (legacy) olarak işaretlenir, yeniler değil. Bütün
-- notlar paylaşılmamış (gizli) başlar. Bu sütun sabit varsayılanla eklendiği
-- için tablo yeniden yazılmaz.
alter table public.notes add column shared boolean not null default false;
alter table public.notes add column legacy boolean not null default true;
alter table public.notes alter column legacy set default false;

-- Var olan hesaplar 'friends', yeni hesaplar 'private'.
alter table public.profiles add column library_visibility text not null default 'friends'
  check (library_visibility in ('public', 'friends', 'private'));
alter table public.profiles alter column library_visibility set default 'private';

-- ── 2. API dışında yardımcılar ───────────────────────────────────────────────
-- `private` şeması PostgREST'e açık değildir (Exposed schemas: public,
-- graphql_public). Buradaki fonksiyonlar rpc/ ile çağrılamaz; yalnızca
-- politikaların içinden çalışır. Hepsi yalnızca okur, kimliği auth.uid()'den
-- alır ve her adı şemasıyla yazar.
create schema private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- Oturum açan okur ile `other` birbirini takip ediyor mu?
create function private.is_friend(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select other is not null
     and other <> (select auth.uid())
     and exists (select 1 from public.follows a where a.follower = (select auth.uid()) and a.followee = other)
     and exists (select 1 from public.follows b where b.follower = other and b.followee = (select auth.uid()));
$$;

-- `owner`ın rafını oturum açan okur görebilir mi?
create function private.can_see_library(owner uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select owner = (select auth.uid())
      or exists (select 1 from public.profiles p
                 where p.id = owner
                   and (p.library_visibility = 'public'
                        or (p.library_visibility = 'friends' and private.is_friend(owner))));
$$;

-- Oturum açan okur bu kitabın bu sayfasına geldi mi, ya da kitabı bitirdi mi?
create function private.reached_page(book text, at int) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_books ub
                 where ub.user_id = (select auth.uid()) and ub.book_id = book
                   and (ub.status = 'read' or ub.page >= at));
$$;

-- Kitap `owner`ın rafında mı?
create function private.on_shelf(owner uuid, book text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_books ub where ub.user_id = owner and ub.book_id = book);
$$;

-- Oturum açan okurla `owner` aynı kulüpte mi, ve `book` o kulübün şu anki kitabı mı?
create function private.shares_current_club_book(owner uuid, book text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.club_books cb
                 join public.club_members me   on me.club_id = cb.club_id and me.user_id = (select auth.uid())
                 join public.club_members them on them.club_id = cb.club_id and them.user_id = owner
                 where cb.book_id = book and cb.status = 'current');
$$;

-- Kitap, oturum açan okur dışında birinin rafında ya da bir kulüpte mi?
create function private.shelved_by_others(book text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_books ub where ub.book_id = book and ub.user_id <> (select auth.uid()))
      or exists (select 1 from public.club_books cb where cb.book_id = book);
$$;

-- ── 3. Kulüp ilerlemesi ve kilitli not işaretleri ────────────────────────────
-- Üye olunan kulübün ŞU ANKİ kitabı için üyelerin yalnızca sayfası ve durumu.
create function public.club_progress(club uuid)
returns table (user_id uuid, book_id text, page int, status text)
language sql stable security definer set search_path = '' as $$
  select ub.user_id, ub.book_id, ub.page, ub.status
  from public.club_books cb
  join public.club_members m on m.club_id = cb.club_id
  join public.user_books ub on ub.user_id = m.user_id and ub.book_id = cb.book_id
  where cb.club_id = club and cb.status = 'current'
    and public.is_club_member(club);
$$;

-- Arkadaşların paylaştığı, henüz gelinmemiş sayfalardaki notların yalnızca
-- yazarı ve sayfası; metni değil.
create function public.locked_note_markers(book text)
returns table (user_id uuid, page int)
language sql stable security definer set search_path = '' as $$
  select n.user_id, n.page from public.notes n
  where n.book_id = book and n.shared and n.user_id <> (select auth.uid())
    and private.is_friend(n.user_id) and not private.reached_page(n.book_id, n.page);
$$;

revoke execute on function public.club_progress(uuid), public.locked_note_markers(text) from public, anon;
grant execute on function public.club_progress(uuid), public.locked_note_markers(text) to authenticated;

-- ── 4. Günlük tabloları yalnızca sahibine açık ───────────────────────────────
-- Uygulama bu tablolarda başkasının satırını hiç okumuyor; görünen bir şey değişmez.
do $$
declare t text;
begin
  foreach t in array array['quotes', 'journal_stickers', 'journal_photos', 'journal_placements', 'reading_sessions'] loop
    execute format('drop policy "Visible to signed-in readers" on public.%I', t);
    execute format('create policy "Owner reads" on public.%I for select to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- ── 5. Katalog: eklemek düzenleme hakkı vermez ───────────────────────────────
-- created_by artık yalnızca kimin eklediğini söyler. Elle eklenen (uuid id'li)
-- bir kitabı ekleyen, kitap başka kimsenin rafında ya da bir kulüpte değilken
-- düzenleyebilir. Aramadan gelen kitaplar istemciden düzenlenemez.
drop policy "Readers fix books they added" on public.books;
create policy "Readers fix a book they added by hand while it is theirs alone"
  on public.books for update to authenticated
  using (created_by = (select auth.uid())
         and id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
         and not private.shelved_by_others(id))
  with check (created_by = (select auth.uid()));

-- Kimlik, ekleyen ve kapak adresi istemciden değiştirilemez. Sütun yetkisi
-- yerine tetikleyici: addCustomBook'un upsert'i (ON CONFLICT DO UPDATE) bütün
-- sütunları yazdığı için sütun yetkisi onu bozardı. fill_book_cover (SECURITY
-- DEFINER) ve servis rolü muaftır.
create function private.books_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' then
    if new.id <> old.id or new.created_by is distinct from old.created_by then
      raise exception 'A book''s id and who added it cannot change' using errcode = '42501';
    end if;
    if new.cover_url is distinct from old.cover_url then
      raise exception 'A book''s cover address cannot be changed here' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
create trigger books_guard before update on public.books
  for each row execute function private.books_guard();

-- Kapak adresleri yalnızca bilinen servislerden. Kontrol 4 (2026-12-03):
-- 62 kitabın 10'unun adresi books.google.com, 52'sinde adres yok, başka
-- kaynak yok. Bu yüzden kural var olan satırlarda da hemen denetlenir; o
-- tarihten sonra uymayan bir adres eklenmişse migration hiçbir şey
-- uygulamadan durur.
alter table public.books add constraint books_cover_url_known_source
  check (cover_url is null
         or cover_url ~ '^https://(covers\.openlibrary\.org|books\.google\.com|books\.googleusercontent\.com)/');

-- ── 6. Post-it: tek kayıt ve hız sınırı (alıcı kuralı M2'de) ────────────────
create unique index postits_one_per_book on public.postits (from_user, to_user, book_id);
create index postits_from_recent on public.postits (from_user, created_at);

create function private.postit_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.postits
      where from_user = new.from_user and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many post-its today' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger postits_rate_limit before insert on public.postits
  for each row execute function private.postit_rate_limit();

-- ── 7. Storage sınırları (yalnızca yeni yüklemeler; var olan dosyalara dokunmaz) ─
update storage.buckets
   set file_size_limit = 3 * 1024 * 1024,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'covers';
update storage.buckets
   set file_size_limit = 15 * 1024 * 1024,
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id in ('avatars', 'journal');

-- ── 8. Kullanılmayan delete_account(): artık çağrılamaz (M3'te silinir) ─────
revoke execute on function public.delete_account() from authenticated;

-- ── 9. private şemasının yetkileri (bütün fonksiyonlar kurulduktan sonra) ───
revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
alter default privileges in schema private revoke execute on functions from public;
