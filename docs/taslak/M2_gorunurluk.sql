-- TASLAK, yalnızca yerel denemede kullanıldı. M2 için onay ayrıca istenecek.
-- M2: Görünürlüğü uygula (docs/rls-onerisi.md, bölüm 2). OTA güncellemesi yayıldıktan sonra.

drop policy "Visible to signed-in readers" on public.notes;
create policy "Own notes, and friends' shared notes up to the page reached"
  on public.notes for select to authenticated
  using (user_id = (select auth.uid())
         or (shared and private.is_friend(user_id) and private.reached_page(book_id, page)));

drop policy "Visible to signed-in readers" on public.user_books;
create policy "Shelf as its owner allows"
  on public.user_books for select to authenticated
  using (user_id = (select auth.uid()) or private.can_see_library(user_id));

-- GEÇİCİ (M3'te kalkar): kulüp ilerlemesini user_books'tan okuyan eski sürümler için.
create policy "Club members see each other's current club book (transitional)"
  on public.user_books for select to authenticated
  using (private.shares_current_club_book(user_id, book_id));

drop policy "Visible to signed-in readers" on public.shelf_layouts;
create policy "Shelf layout as its owner allows"
  on public.shelf_layouts for select to authenticated
  using (user_id = (select auth.uid()) or private.can_see_library(user_id));

drop policy "Readers leave post-its" on public.postits;
create policy "Readers leave post-its on friends' books"
  on public.postits for insert to authenticated
  with check (from_user = (select auth.uid())
              and private.is_friend(to_user)
              and private.on_shelf(to_user, book_id));
