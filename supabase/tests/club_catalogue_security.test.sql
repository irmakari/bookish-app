-- Club columns and catalogue moderation. Runs once the draft is applied
-- (supabase/migrations/20261212000000_kulup_ve_katalog_guvenligi.sql).
--
-- gvn.kurucu owns a club; gvn.kurban is a bystander whose quota must stay
-- theirs; gvn.yonetici is an admin.

do $$
begin
  if to_regprocedure('public.admin_fix_book(text, text, text)') is null then
    raise notice 'skip  club and catalogue security is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['gvn.kurucu', 'gvn.kurban', 'gvn.yonetici']) h;
  insert into public.admins (user_id) values (tests.id('gvn.yonetici'));
  insert into public.clubs (id, name, owner, invite_code) values
    ('00000000-0000-0000-0000-0000000009c1', 'Kulüp', tests.id('gvn.kurucu'), 'GVN0C0DE');
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-0000000009c1', tests.id('gvn.kurucu'), 'owner');
  insert into public.books (id, title, author, pages) values ('isbn-9780000000901', 'Kötü Başlık', 'Kötü Yazar', 100);
end;
$$;

-- The owner still edits what is theirs to edit
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'gvn.kurucu') then return; end if;
  perform tests.act_as(tests.id('gvn.kurucu'));
  update public.clubs set name = 'Yeni Ad', about = 'Tanıtım', color = '#112233', max_members = 10, is_public = true
  where id = '00000000-0000-0000-0000-0000000009c1';
  perform tests.check(
    (select name = 'Yeni Ad' and about = 'Tanıtım' and max_members = 10 and is_public from public.clubs
     where id = '00000000-0000-0000-0000-0000000009c1'),
    'the owner edits name, about, colour, seats and openness');
end $$;
rollback;

-- …but not who owns it
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'gvn.kurucu') then return; end if;
  perform tests.act_as(tests.id('gvn.kurucu'));
  begin
    update public.clubs set owner = tests.id('gvn.kurban') where id = '00000000-0000-0000-0000-0000000009c1';
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'the owner cannot hand the club to someone else by changing owner');
end $$;
rollback;

-- …nor its invite code
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'gvn.kurucu') then return; end if;
  perform tests.act_as(tests.id('gvn.kurucu'));
  begin
    update public.clubs set invite_code = 'AAAAAAAA' where id = '00000000-0000-0000-0000-0000000009c1';
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'the owner cannot set a guessable invite code');
end $$;
rollback;

do $$ begin
  if not exists (select 1 from tests.ids where handle = 'gvn.kurban') then return; end if;
  perform tests.check(
    (select count(*) from public.clubs where owner = tests.id('gvn.kurban')) = 0,
    'the bystander owns no club after the attempts');
end $$;

-- Catalogue: only an admin fixes a book, and only an admin finds books
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'gvn.kurucu') then return; end if;
  perform tests.act_as(tests.id('gvn.kurucu'));
  perform tests.check(not public.admin_fix_book('isbn-9780000000901', 'Benim Başlığım', ''), 'a reader cannot fix a catalogue book');
  perform tests.check(not exists (select 1 from public.admin_find_books('Kötü')), 'a reader finds nothing through the admin search');
  execute 'reset role';
  perform tests.check((select title from public.books where id = 'isbn-9780000000901') = 'Kötü Başlık', 'the title stays after the reader''s try');
end $$;
rollback;

begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'gvn.yonetici') then return; end if;
  perform tests.act_as(tests.id('gvn.yonetici'));
  perform tests.check(exists (select 1 from public.admin_find_books('Kötü') where id = 'isbn-9780000000901'), 'the admin finds the book by title');
  perform tests.check(exists (select 1 from public.admin_find_books('isbn-9780000000901')), 'the admin finds the book by id');
  perform tests.check(not exists (select 1 from public.admin_find_books('K')), 'a one-letter search finds nothing');
  perform tests.check(not public.admin_fix_book('isbn-9780000000901', '   ', 'Yazar'), 'an empty title is refused');
  perform tests.check(public.admin_fix_book('isbn-9780000000901', 'Doğru Başlık', 'Doğru Yazar'), 'the admin fixes the book');
  execute 'reset role';
  perform tests.check(
    (select title = 'Doğru Başlık' and author = 'Doğru Yazar' from public.books where id = 'isbn-9780000000901'),
    'the fixed title and author are saved');
end $$;
rollback;

-- Regression (review P1-2): a search book already in the catalogue is
-- shelved again (a page or status change) without the app writing the book.
-- The app skips the catalogue write for it (src/features/library/catalogue.ts);
-- the database refuses the old "insert if missing" fallback, which is why.
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'gvn.kurban') then return; end if;
  perform tests.act_as(tests.id('gvn.kurban'));
  perform tests.check(exists (select 1 from public.books where id = 'isbn-9780000000901'),
    're-save: the reader can see the search book is already in the catalogue');
  insert into public.user_books (user_id, book_id, status, page) values (tests.id('gvn.kurban'), 'isbn-9780000000901', 'reading', 10);
  insert into public.user_books (user_id, book_id, status, page) values (tests.id('gvn.kurban'), 'isbn-9780000000901', 'reading', 42)
    on conflict (user_id, book_id) do update set page = excluded.page;
  perform tests.check(
    (select page from public.user_books where user_id = tests.id('gvn.kurban') and book_id = 'isbn-9780000000901') = 42,
    're-save: the shelf entry of an existing search book saves again');
  begin
    insert into public.books (id, title, author, pages, created_by)
      values ('isbn-9780000000901', 'Kötü Başlık', 'Kötü Yazar', 100, tests.id('gvn.kurban'))
      on conflict (id) do nothing;
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 're-save: the old direct fallback is refused even for an existing search book');
  perform tests.check((select title from public.books where id = 'isbn-9780000000901') = 'Kötü Başlık',
    're-save: the catalogue row is untouched');
end $$;
rollback;
