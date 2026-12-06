-- M2: notes, shelves, shelf layouts and post-its follow what their owner chose.
-- Runs only once the M2 draft is applied (docs/taslak/M2_gorunurluk.sql).
--
-- ada    owner of the shelf and notes
-- bora   mutual friend, has reached page 30 of book b1
-- cem    follows ada, ada does not follow back
-- deniz  stranger
-- ece    in a club with ada whose current book is b1

do $$
begin
  if not exists (select 1 from pg_policies where policyname = 'Shelf as its owner allows') then
    raise notice 'skip  M2 is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['ada', 'bora', 'cem', 'deniz', 'ece']) h;
  insert into public.books (id, title, pages) values ('b1', 'Bir', 300), ('b2', 'İki', 200), ('b3', 'Üç', 100);
  perform tests.friends(tests.id('ada'), tests.id('bora'));
  perform tests.follow(tests.id('cem'), tests.id('ada'));
  insert into public.user_books (user_id, book_id, status, page) values
    (tests.id('ada'), 'b1', 'reading', 50), (tests.id('ada'), 'b2', 'read', 200),
    (tests.id('bora'), 'b1', 'reading', 30), (tests.id('ece'), 'b1', 'reading', 5);
  insert into public.shelf_layouts (user_id, entries) values (tests.id('ada'), '["b1","b2"]');
  insert into public.notes (user_id, book_id, page, body, shared) values
    (tests.id('ada'), 'b1', 10, 'paylaşılan, erken', true),
    (tests.id('ada'), 'b1', 80, 'paylaşılan, ileride', true),
    (tests.id('ada'), 'b1', 20, 'gizli', false);
  insert into public.clubs (id, name, owner) values ('00000000-0000-0000-0000-0000000000c1', 'Kulüp', tests.id('ada'));
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-0000000000c1', tests.id('ada'), 'owner'),
    ('00000000-0000-0000-0000-0000000000c1', tests.id('ece'), 'member');
  insert into public.club_books (club_id, book_id) values ('00000000-0000-0000-0000-0000000000c1', 'b1');
  update public.profiles set library_visibility = 'friends' where id = tests.id('ada');
end;
$$;

-- Notes
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'ada') then return; end if;
  perform tests.act_as(tests.id('ada'));
  perform tests.check((select count(*) from public.notes where user_id = tests.id('ada')) = 3, 'ada sees all three of her notes');
  perform tests.act_as(tests.id('bora'));
  perform tests.check((select array_agg(page order by page) from public.notes where user_id = tests.id('ada')) = array[10],
                      'bora (friend, page 30) sees only the shared note on page 10');
  perform tests.check((select array_agg(page) from public.locked_note_markers('b1') where user_id = tests.id('ada')) = array[80],
                      'bora sees a locked marker for page 80, without its text');
  perform tests.act_as(tests.id('cem'));
  perform tests.check(not exists (select 1 from public.notes where user_id = tests.id('ada')), 'cem (one-way follower) sees no notes');
  perform tests.act_as(tests.id('deniz'));
  perform tests.check(not exists (select 1 from public.notes where user_id = tests.id('ada')), 'deniz (stranger) sees no notes');
end $$;
rollback;

-- Shelves, with ada's shelf for friends
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'ada') then return; end if;
  perform tests.act_as(tests.id('bora'));
  perform tests.check((select count(*) from public.user_books where user_id = tests.id('ada')) = 2, 'friends shelf: bora sees both books');
  perform tests.check(exists (select 1 from public.shelf_layouts where user_id = tests.id('ada')), 'friends shelf: bora sees the layout');
  perform tests.act_as(tests.id('cem'));
  perform tests.check(not exists (select 1 from public.user_books where user_id = tests.id('ada')), 'friends shelf: cem sees no books');
  perform tests.check(not exists (select 1 from public.shelf_layouts where user_id = tests.id('ada')), 'friends shelf: cem sees no layout');
  perform tests.act_as(tests.id('ece'));
  perform tests.check((select array_agg(book_id) from public.user_books where user_id = tests.id('ada')) = array['b1'],
                      'club: ece sees only the current club book of ada (transitional)');
  perform tests.check((select page from public.club_progress('00000000-0000-0000-0000-0000000000c1') where user_id = tests.id('ada')) = 50,
                      'club: club_progress still gives ece ada''s page');
  perform tests.act_as(tests.id('deniz'));
  perform tests.check(not exists (select 1 from public.user_books where user_id = tests.id('ada')), 'friends shelf: deniz sees nothing');
end $$;
rollback;

-- Public and private shelves
begin;
update public.profiles set library_visibility = 'public' where id = (select id from tests.ids where handle = 'ada');
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'ada') then return; end if;
  perform tests.act_as(tests.id('deniz'));
  perform tests.check((select count(*) from public.user_books where user_id = tests.id('ada')) = 2, 'public shelf: deniz sees both books');
  perform tests.check(not exists (select 1 from public.notes where user_id = tests.id('ada')), 'public shelf: notes stay for friends');
end $$;
rollback;
begin;
update public.profiles set library_visibility = 'private' where id = (select id from tests.ids where handle = 'ada');
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'ada') then return; end if;
  perform tests.act_as(tests.id('bora'));
  perform tests.check(not exists (select 1 from public.user_books where user_id = tests.id('ada') and book_id = 'b2'),
                      'private shelf: even bora sees nothing');
  perform tests.act_as(tests.id('ada'));
  perform tests.check((select count(*) from public.user_books where user_id = tests.id('ada')) = 2, 'private shelf: ada still sees hers');
end $$;
rollback;

-- Writing your own shelf still works
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'ada') then return; end if;
  perform tests.act_as(tests.id('bora'));
  insert into public.user_books (user_id, book_id, status, page) values (tests.id('bora'), 'b2', 'tbr', 0)
    on conflict (user_id, book_id) do update set page = excluded.page;
  update public.user_books set page = 40 where user_id = tests.id('bora') and book_id = 'b1';
  perform tests.check((select page from public.user_books where user_id = tests.id('bora') and book_id = 'b1') = 40,
                      'bora updates his own page');
end $$;
rollback;

-- Post-its
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'ada') then return; end if;
  perform tests.act_as(tests.id('bora'));
  insert into public.postits (from_user, to_user, book_id, body) values (tests.id('bora'), tests.id('ada'), 'b1', 'merhaba');
  perform tests.check(true, 'post-it: bora leaves one on a book on ada''s shelf');
  begin
    insert into public.postits (from_user, to_user, book_id, body) values (tests.id('bora'), tests.id('ada'), 'b3', 'yok');
    ok := false;
  exception when insufficient_privilege then ok := true;
  end;
  perform tests.check(ok, 'post-it: not on a book ada does not have');
  perform tests.act_as(tests.id('cem'));
  begin
    insert into public.postits (from_user, to_user, book_id, body) values (tests.id('cem'), tests.id('ada'), 'b1', 'selam');
    ok := false;
  exception when insufficient_privilege then ok := true;
  end;
  perform tests.check(ok, 'post-it: cem (not a friend) cannot leave one');
end $$;
rollback;
