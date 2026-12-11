-- Kulüp ve katalog güvenliği (App Store denetimi, 2026-12-11: P1-6, P1-7).
-- TASLAK: push'tan hemen önce supabase/migrations/20261212000000_kulup_ve_katalog_guvenligi.sql
-- olarak taşınır. Push'u kullanıcı çalıştırır.
--
-- Sıra (hepsi aynı `db push` içinde; dosya adları bu sırayı zaten verir):
--   20261211040000_postit_limiti          (zaten migrations'da)
--   20261211050000_kulup_limiti           (zaten migrations'da)
--   20261212000000_kulup_ve_katalog_guvenligi   (bu dosya)
--   20261212005000_kulup_sahibi_onarimi
--   20261212010000_moderasyon
--   20261212020000_moderasyon_ek
-- kulup_limiti kurulan kulüpleri clubs.owner'dan sayar; bu dosya o sütunu
-- istemciye kapatır, kulup_sahibi_onarimi de daha önce değiştirilmiş olanları
-- club_members'taki sahibe geri çevirir. İkisinin aynı push'ta gitmesi yeter.
--
-- 1. Kulüp: sahibi yalnızca adı, tanıtımı, rengi, üye sınırını ve açık/kapalı
--    oluşunu değiştirebilir. `owner`, `invite_code`, `id` ve `created_at` artık
--    istemciden yazılamaz. Öncesinde sahip `owner`'ı başka birine çevirip onun
--    kulüp kotasını doldurabiliyor ya da davet kodunu tahmin edilir bir şeye
--    çevirebiliyordu (politika sahipliği club_members'tan kontrol ediyor).
-- 2. Katalog: aramadan gelen kitapları (isbn-, gb-, ol-) artık yalnızca
--    book-search fonksiyonu yazar (docs/taslak/katalog_ilk_yazma.sql'in aynısı;
--    fonksiyon 2026-12-06'da yayına alındı). İstemci yalnızca elle eklediği ve
--    uygulamanın kendi kataloğundaki kitapları ekleyebilir.
-- 3. Yönetici katalogdaki uygunsuz bir başlığı ya da yazarı düzeltebilir ve
--    katalogda arama yapabilir. Kitap silinmez: okurların raflarından gitmesin.
--
-- Idempotent: iki kez çalıştırılabilir.

-- ── 1. Kulüp sütunları ──────────────────────────────────────────────────────
-- Bütün tablo güncelleme yetkisi yerine yalnızca düzenlenebilen sütunlar.
-- Satır kuralı ("The owner edits the club") olduğu gibi kalır. create_club ve
-- diğer kulüp fonksiyonları SECURITY DEFINER olduğu için bundan etkilenmez.
revoke update on public.clubs from authenticated;
grant update (name, about, color, max_members, is_public) on public.clubs to authenticated;

-- ── 2. Katalogda ilk yazma ──────────────────────────────────────────────────
drop policy if exists "Readers add books" on public.books;
drop policy if exists "Readers add books that are not from a search" on public.books;
create policy "Readers add books that are not from a search"
  on public.books for insert to authenticated
  with check (created_by = (select auth.uid()) and id !~ '^(isbn|gb|ol)-');

-- ── 3. Yönetici: katalogda arama ve düzeltme ────────────────────────────────
-- Uygunsuz bir başlık ya da yazar yerine düzgünü yazılır. Boş başlık olmaz.
-- Yönetici değilse ya da kitap yoksa false.
create or replace function public.admin_fix_book(book text, title text, author text)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  new_title text := left(trim(coalesce(title, '')), 200);
  new_author text := left(trim(coalesce(author, '')), 120);
begin
  if not (select public.is_admin()) or new_title = '' then
    return false;
  end if;
  update public.books set title = new_title, author = new_author where id = book;
  return found;
end;
$$;
revoke execute on function public.admin_fix_book(text, text, text) from public, anon;
grant execute on function public.admin_fix_book(text, text, text) to authenticated;

-- Başlıkta, yazarda ya da id'de geçen kitaplar, en yenisi önce. Rafta olsun
-- olmasın; aramadan eklenen ama kimsenin rafında olmayan uygunsuz bir satır
-- da bulunsun diye.
create or replace function public.admin_find_books(search text)
returns table (
  id text,
  title text,
  author text,
  readers int,
  reading int,
  added_by text,
  created_at timestamptz,
  cover_path text
)
language sql security definer set search_path = '' stable as $$
  select
    b.id,
    b.title,
    b.author,
    (select count(*)::int from public.user_books u where u.book_id = b.id),
    (select count(*)::int from public.user_books u where u.book_id = b.id and u.status = 'reading'),
    coalesce(nullif(p.name, ''), p.handle),
    b.created_at,
    b.cover_path
  from public.books b
  left join public.profiles p on p.id = b.created_by
  where (select public.is_admin())
    and char_length(trim(coalesce(search, ''))) >= 2
    and (b.title ilike '%' || trim(search) || '%'
         or b.author ilike '%' || trim(search) || '%'
         or b.id = trim(search))
  order by b.created_at desc
  limit 50;
$$;
revoke execute on function public.admin_find_books(text) from public, anon;
grant execute on function public.admin_find_books(text) to authenticated;
