-- M2: Gizlilik ayarlarını veritabanında uygula (docs/rls-onerisi.md, bölüm 2).
-- TASLAK: push'tan hemen önce supabase/migrations/20261206000000_privacy_visibility.sql
-- olarak taşınır. Push'u kullanıcı çalıştırır.
--
-- Uygulama tarafı 2026-12-04 OTA'sıyla (PR #17) çıktı; o sürümden beri uygulama
-- bu kuralları zaten kendisi uyguluyor. M2 aynı kuralları veritabanında kilitler.
-- Eski sürümde ne değişir: docs/rls-onerisi.md, bölüm 4.
--
-- Yeniden çalıştırılabilir: Supabase CLI daha önce üç kez migration'ı uygulayıp
-- kaydedemedi ("already exists"). Her politika önce "if exists" ile silinir, sonra
-- kurulur; ikinci kez çalışırsa aynı sonuca varır.

-- ── Notlar: kendi notların; arkadaşın paylaştığı notlar, o sayfaya geldiysen ──
drop policy if exists "Visible to signed-in readers" on public.notes;
drop policy if exists "Own notes, and friends' shared notes up to the page reached" on public.notes;
create policy "Own notes, and friends' shared notes up to the page reached"
  on public.notes for select to authenticated
  using (user_id = (select auth.uid())
         or (shared and private.is_friend(user_id) and private.reached_page(book_id, page)));

-- ── Raf: sahibinin "Rafımı kimler görebilir" seçimine göre ───────────────────
drop policy if exists "Visible to signed-in readers" on public.user_books;
drop policy if exists "Shelf as its owner allows" on public.user_books;
create policy "Shelf as its owner allows"
  on public.user_books for select to authenticated
  using (user_id = (select auth.uid()) or private.can_see_library(user_id));

-- GEÇİCİ (M3'te kalkar): kulüp ilerlemesini hâlâ user_books'tan okuyan eski
-- sürümler için. Yalnızca kulübün ŞU ANKİ kitabının satırı açılır.
drop policy if exists "Club members see each other's current club book (transitional)" on public.user_books;
create policy "Club members see each other's current club book (transitional)"
  on public.user_books for select to authenticated
  using (private.shares_current_club_book(user_id, book_id));

drop policy if exists "Visible to signed-in readers" on public.shelf_layouts;
drop policy if exists "Shelf layout as its owner allows" on public.shelf_layouts;
create policy "Shelf layout as its owner allows"
  on public.shelf_layouts for select to authenticated
  using (user_id = (select auth.uid()) or private.can_see_library(user_id));

-- ── Post-it: yalnızca karşılıklı arkadaşa, onun rafındaki bir kitaba ─────────
drop policy if exists "Readers leave post-its" on public.postits;
drop policy if exists "Readers leave post-its on friends' books" on public.postits;
create policy "Readers leave post-its on friends' books"
  on public.postits for insert to authenticated
  with check (from_user = (select auth.uid())
              and private.is_friend(to_user)
              and private.on_shelf(to_user, book_id));
