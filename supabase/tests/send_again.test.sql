-- A comment, club note or chat message sent again with the same id, after
-- the first try's answer was lost: the app sends it as an insert that does
-- nothing on a clash (upsert with ignoreDuplicates, feedStore.ts and
-- clubStore.ts), so a try that had reached the server leaves one row and one
-- notification.
--
-- ece writes a post and a comment; can, her friend, answers it twice with
-- the same id. ece founds a club, can joins and writes the same note, and
-- the same chat message, twice.

do $$
declare
  club uuid;
  code text;
begin
  insert into tests.ids select h, tests.reader(h) from unnest(array['ay.ece', 'ay.can']) h;
  insert into public.books (id, title, pages) values ('ay1', 'Kitap', 100) on conflict do nothing;
  perform tests.friends(tests.id('ay.ece'), tests.id('ay.can'));
  insert into public.posts (id, user_id, kind, body)
  values ('00000000-0000-0000-0000-0000000ae001', tests.id('ay.ece'), 'update', 'ece yazdı');
  insert into public.comments (id, post_id, user_id, body)
  values ('00000000-0000-0000-0000-0000000ae002', '00000000-0000-0000-0000-0000000ae001', tests.id('ay.ece'), 'ece yorumladı');
  perform tests.act_as(tests.id('ay.ece'));
  club := public.create_club('Aynı kulüp', '', '#2F4A3A', 'ay1', current_date + 30);
  execute 'reset role';
  insert into tests.ids values ('ay.club', club);
  select invite_code into code from public.clubs where id = club;
  perform tests.act_as(tests.id('ay.can'));
  perform public.join_club(code);
  execute 'reset role';
end;
$$;

begin;
do $$
declare
  answer uuid := '00000000-0000-0000-0000-0000000ae003';
  told integer;
begin
  perform tests.act_as(tests.id('ay.can'));
  for i in 1..2 loop
    insert into public.comments (id, post_id, user_id, body, parent_id)
    values (answer, '00000000-0000-0000-0000-0000000ae001', tests.id('ay.can'), 'can yanıtladı',
            '00000000-0000-0000-0000-0000000ae002')
    on conflict (id) do nothing;
  end loop;
  execute 'reset role';
  perform tests.check((select count(*) from public.comments where id = answer) = 1, 'comment: sent twice, saved once');
  select count(*) into told from public.notifications where recipient = tests.id('ay.ece') and kind = 'reply';
  perform tests.check(told = 1, 'comment: the answer is told once');
end $$;
rollback;

begin;
do $$
declare
  note uuid := '00000000-0000-0000-0000-0000000ae004';
  book uuid := (select id from public.club_books where club_id = tests.id('ay.club') and status = 'current');
begin
  perform tests.act_as(tests.id('ay.can'));
  for i in 1..2 loop
    insert into public.club_notes (id, club_book_id, user_id, page, body)
    values (note, book, tests.id('ay.can'), 12, 'can not aldı')
    on conflict (id) do nothing;
  end loop;
  execute 'reset role';
  perform tests.check((select count(*) from public.club_notes where id = note) = 1, 'club note: sent twice, saved once');
end $$;
rollback;

begin;
do $$
declare
  said uuid := '00000000-0000-0000-0000-0000000ae005';
begin
  perform tests.act_as(tests.id('ay.can'));
  for i in 1..2 loop
    insert into public.club_messages (id, club_id, user_id, page, body)
    values (said, tests.id('ay.club'), tests.id('ay.can'), 12, 'can yazdı')
    on conflict (id) do nothing;
  end loop;
  execute 'reset role';
  perform tests.check((select count(*) from public.club_messages where id = said) = 1, 'chat: sent twice, saved once');
end $$;
rollback;
