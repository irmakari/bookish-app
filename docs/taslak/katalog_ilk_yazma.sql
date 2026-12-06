-- W3: Katalogda ilk yazma (docs/takip-listesi.md). İKİNCİ ADIM.
-- TASLAK: supabase/migrations/2026120?000000_catalogue_first_write.sql olarak, ancak
--   1) book-search fonksiyonunun yeni hali yayına alındıktan
--      (npx supabase functions deploy book-search) ve
--   2) bu sürümü getiren OTA okurlara ulaştıktan sonra
-- uygulanır. Daha önce uygulanırsa eski sürümde aramadan kitap eklemek
-- "kaydedilemedi" der (M2'deki gibi sıra önemli).
--
-- Aramadan gelen kitapların (isbn-, gb-, ol- ile başlayan id'ler) katalog satırını
-- artık yalnızca book-search fonksiyonu yazar; başlığı, yazarı ve sayfa sayısını
-- kaynaktan kendisi okur. İstemci yalnızca elle eklediği (uuid id'li) ve uygulamanın
-- kendi kataloğundaki kitapları ekleyebilir.

drop policy if exists "Readers add books" on public.books;
drop policy if exists "Readers add books that are not from a search" on public.books;
create policy "Readers add books that are not from a search"
  on public.books for insert to authenticated
  with check (created_by = (select auth.uid()) and id !~ '^(isbn|gb|ol)-');
