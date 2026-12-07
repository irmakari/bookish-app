-- Hobi rafı: puzzle books on a reader's shelf and the puzzles solved each
-- day. Runs once docs/taslak/hobi_rafi.sql is applied.
--
-- defne keeps puzzle books, ilke is her friend, both are in defne's
-- challenges.

do $$
begin
  if to_regclass('public.puzzle_days') is null then
    raise notice 'skip  hobi rafı is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['defne', 'ilke']) h;
  perform tests.friends(tests.id('defne'), tests.id('ilke'));
  insert into public.books (id, title, pages, created_by) values
    ('hobi-sudoku', 'Sudoku orta seviye', 140, tests.id('defne')),
    ('hobi-murdle', 'Murdle', 200, tests.id('defne')),
    ('hobi-roman', 'Bir roman', 300, tests.id('defne'));
end;
$$;

-- A puzzle book on the shelf, and what it may hold.
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'defne') then return; end if;
  perform tests.act_as(tests.id('defne'));

  insert into public.user_books (user_id, book_id, status, page, hobby, puzzle_kind, puzzles)
  values (tests.id('defne'), 'hobi-sudoku', 'reading', 47, true, 'sudoku', 120);
  perform tests.check((select hobby and puzzles = 120 and page = 47 from public.user_books where book_id = 'hobi-sudoku'),
    'defne puts a sudoku book on her hobby shelf');

  insert into public.user_books (user_id, book_id, status) values (tests.id('defne'), 'hobi-roman', 'reading');
  perform tests.check(not (select hobby from public.user_books where book_id = 'hobi-roman'), 'an ordinary book is not a puzzle book');

  begin
    update public.user_books set puzzle_kind = 'chess' where book_id = 'hobi-sudoku'; ok := false;
  exception when check_violation then ok := true; end;
  perform tests.check(ok, 'an unknown puzzle kind is refused');

  begin
    update public.user_books set puzzles = 0 where book_id = 'hobi-sudoku'; ok := false;
  exception when check_violation then ok := true; end;
  perform tests.check(ok, 'a book of no puzzles is refused');

  begin
    update public.user_books set page = 121 where book_id = 'hobi-sudoku'; ok := false;
  exception when check_violation then ok := true; end;
  perform tests.check(ok, 'no more solved than the book has');

  update public.user_books set page = 120, status = 'read' where book_id = 'hobi-sudoku';
  perform tests.check((select page from public.user_books where book_id = 'hobi-sudoku') = 120, 'all of them is fine');

  update public.user_books set hobby = false, page = 200 where book_id = 'hobi-sudoku';
  perform tests.check((select page from public.user_books where book_id = 'hobi-sudoku') = 200,
    'taken back to the reading shelf, page is pages again');
end $$;
rollback;

-- Days: the reader's own, and only for books on her shelf.
begin;
do $$
declare ok boolean; changed int;
begin
  if not exists (select 1 from tests.ids where handle = 'defne') then return; end if;
  perform tests.act_as(tests.id('defne'));
  insert into public.user_books (user_id, book_id, status, page, hobby, puzzle_kind, puzzles)
  values (tests.id('defne'), 'hobi-sudoku', 'reading', 47, true, 'sudoku', 120);

  insert into public.puzzle_days (user_id, book_id, day, solved) values (tests.id('defne'), 'hobi-sudoku', current_date, 1);
  insert into public.puzzle_days (user_id, book_id, day, solved) values (tests.id('defne'), 'hobi-sudoku', current_date, 3)
  on conflict (user_id, book_id, day) do update set solved = excluded.solved;
  perform tests.check((select solved from public.puzzle_days where book_id = 'hobi-sudoku' and day = current_date) = 3,
    'a day is written over, one row per day');
  insert into public.puzzle_days (user_id, book_id, day, solved) values (tests.id('defne'), 'hobi-sudoku', current_date - 1, 2);

  begin
    insert into public.puzzle_days (user_id, book_id, day, solved) values (tests.id('defne'), 'hobi-murdle', current_date, 1); ok := false;
  exception when foreign_key_violation then ok := true; end;
  perform tests.check(ok, 'no days for a book not on her shelf');

  begin
    insert into public.puzzle_days (user_id, book_id, day, solved) values (tests.id('defne'), 'hobi-sudoku', current_date - 2, 501); ok := false;
  exception when check_violation then ok := true; end;
  perform tests.check(ok, 'more than 500 in a day is refused');

  begin
    insert into public.puzzle_days (user_id, book_id, day, solved) values (tests.id('defne'), 'hobi-sudoku', current_date - 2, -1); ok := false;
  exception when check_violation then ok := true; end;
  perform tests.check(ok, 'a negative day is refused');

  perform tests.act_as(tests.id('ilke'));
  perform tests.check((select count(*) from public.puzzle_days) = 0, 'ilke, her friend, does not see her days');
  update public.puzzle_days set solved = 0;
  get diagnostics changed = row_count;
  perform tests.check(changed = 0, 'nor change them');
  delete from public.puzzle_days;
  get diagnostics changed = row_count;
  perform tests.check(changed = 0, 'nor delete them');
  insert into public.user_books (user_id, book_id, status) values (tests.id('ilke'), 'hobi-sudoku', 'reading');
  begin
    insert into public.puzzle_days (user_id, book_id, day, solved) values (tests.id('defne'), 'hobi-sudoku', current_date - 3, 9); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'nor write a day as her');

  perform tests.act_as(tests.id('defne'));
  perform tests.check((select sum(solved) from public.puzzle_days) = 5, 'defne still has her 5 puzzles');
  delete from public.user_books where book_id = 'hobi-sudoku' and user_id = tests.id('defne');
  perform tests.check((select count(*) from public.puzzle_days) = 0, 'taking the book off the shelf takes its days');
end $$;
rollback;

-- Challenges count reading only.
begin;
do $$
declare v int;
begin
  if not exists (select 1 from tests.ids where handle = 'defne') then return; end if;
  insert into public.challenges (id, title, kind, target, starts_on, ends_on, owner) values
    ('00000000-0000-0000-0000-0000000000e1', 'Aralık’ta 3 kitap', 'books', 3, current_date - 5, current_date + 20, tests.id('defne')),
    ('00000000-0000-0000-0000-0000000000e2', 'Seçtiklerim', 'picked', 2, current_date - 5, current_date + 20, tests.id('defne'));
  insert into public.challenge_members (challenge_id, user_id) values
    ('00000000-0000-0000-0000-0000000000e1', tests.id('defne')),
    ('00000000-0000-0000-0000-0000000000e1', tests.id('ilke')),
    ('00000000-0000-0000-0000-0000000000e2', tests.id('defne'));
  insert into public.user_books (user_id, book_id, status, page, finished_at, hobby, puzzle_kind, puzzles) values
    (tests.id('defne'), 'hobi-sudoku', 'read', 120, current_date, true, 'sudoku', 120),
    (tests.id('defne'), 'hobi-murdle', 'read', 100, current_date, true, 'logic', 100),
    (tests.id('defne'), 'hobi-roman', 'read', 300, current_date, false, null, null);
  insert into public.challenge_books (challenge_id, user_id, book_id) values
    ('00000000-0000-0000-0000-0000000000e2', tests.id('defne'), 'hobi-murdle'),
    ('00000000-0000-0000-0000-0000000000e2', tests.id('defne'), 'hobi-roman');

  perform tests.act_as(tests.id('ilke'));
  select value into v from public.challenge_progress('00000000-0000-0000-0000-0000000000e1') where user_id = tests.id('defne');
  perform tests.check(v = 1, 'books read: the novel counts, the two puzzle books do not (got ' || v || ')');

  perform tests.act_as(tests.id('defne'));
  select value into v from public.challenge_progress('00000000-0000-0000-0000-0000000000e2') where user_id = tests.id('defne');
  perform tests.check(v = 1, 'picked books: a picked puzzle book does not count (got ' || v || ')');
end $$;
rollback;
