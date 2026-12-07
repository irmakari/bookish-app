-- Book clubs: who sees a club, joining by code, leaving and closing, moving
-- on to the next book, and who may write notes and chat lines.
--
-- kerem founds a club; leyla joins with the code; metin is not a member.

do $$
declare
  club uuid;
begin
  insert into tests.ids select h, tests.reader(h) from unnest(array['kerem', 'leyla', 'metin']) h;
  insert into public.books (id, title, pages) values
    ('k1', 'Kuyucaklı Yusuf', 220), ('k2', 'İçimizdeki Şeytan', 260), ('k3', 'Sırça Köşk', 180)
  on conflict do nothing;
  perform tests.act_as(tests.id('kerem'));
  club := public.create_club('  Salı okurları  ', ' Ayda bir kitap ', '#2F4A3A', 'k1', current_date + 30);
  execute 'reset role';
  insert into tests.ids values ('club', club);
end;
$$;

-- Founding: the founder is the owner, the book is current, the name is trimmed.
do $$ begin
  perform tests.act_as(tests.id('kerem'));
  perform tests.check((select name from public.clubs where id = tests.id('club')) = 'Salı okurları', 'club name is trimmed');
  perform tests.check((select role from public.club_members where club_id = tests.id('club') and user_id = tests.id('kerem')) = 'owner',
                      'the founder is the owner');
  perform tests.check((select count(*) from public.club_books where club_id = tests.id('club') and status = 'current') = 1,
                      'the first book is current');
  perform tests.check(length((select invite_code from public.clubs where id = tests.id('club'))) = 8, 'an 8-letter invite code');
  execute 'reset role';
end $$;

-- A stranger sees nothing of the club, but the code shows a preview.
do $$
declare
  code text;
  p record;
begin
  select invite_code into code from public.clubs where id = tests.id('club');
  perform tests.act_as(tests.id('metin'));
  perform tests.check(not exists (select 1 from public.clubs where id = tests.id('club')), 'a stranger does not see the club');
  perform tests.check(not exists (select 1 from public.club_members where club_id = tests.id('club')), 'a stranger does not see its members');
  perform tests.check(not exists (select 1 from public.club_books where club_id = tests.id('club')), 'a stranger does not see its books');
  perform tests.check(not exists (select 1 from public.club_progress(tests.id('club'))), 'a stranger gets no progress');
  select * into p from public.club_preview(lower(' ' || code || ' '));
  perform tests.check(p.name = 'Salı okurları' and p.book_id = 'k1' and p.members = 1 and not p.joined,
                      'the code (any case, with spaces) shows a preview');
  perform tests.check(not exists (select 1 from public.club_preview('ZZZZZZZZ')), 'a wrong code shows nothing');
  begin
    perform public.join_club('ZZZZZZZZ');
    perform tests.check(false, 'a wrong code does not join');
  exception when no_data_found then
    perform tests.check(true, 'a wrong code does not join');
  end;
  begin
    insert into public.club_members (club_id, user_id) values (tests.id('club'), tests.id('metin'));
    perform tests.check(false, 'nobody adds themselves to a club directly');
  exception when insufficient_privilege then
    perform tests.check(true, 'nobody adds themselves to a club directly');
  end;
  execute 'reset role';
end $$;

-- Joining with the code, twice, makes one membership.
do $$
declare
  code text;
begin
  select invite_code into code from public.clubs where id = tests.id('club');
  perform tests.act_as(tests.id('leyla'));
  perform tests.check(public.join_club(lower(code)) = tests.id('club'), 'leyla joins with the code in small letters');
  perform tests.check(public.join_club(code) = tests.id('club'), 'joining again is harmless');
  perform tests.check((select count(*) from public.club_members where club_id = tests.id('club') and user_id = tests.id('leyla')) = 1,
                      'one membership');
  perform tests.check((select joined from public.club_preview(code)), 'the preview knows leyla is in');
  perform tests.check(exists (select 1 from public.clubs where id = tests.id('club')), 'a member sees the club');
  perform tests.check((select count(*) from public.club_members where club_id = tests.id('club')) = 2, 'a member sees both members');
  execute 'reset role';
end $$;

-- Notes and chat: members only, own lines only.
do $$
declare
  cb uuid;
  other uuid;
begin
  select id into cb from public.club_books where club_id = tests.id('club') and status = 'current';
  insert into public.clubs (id, name, owner) values ('00000000-0000-0000-0000-0000000000d1', 'Başka kulüp', tests.id('metin'));
  insert into public.club_books (id, club_id, book_id) values ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d1', 'k3')
  returning id into other;

  perform tests.act_as(tests.id('leyla'));
  insert into public.club_notes (club_book_id, user_id, page, body) values (cb, tests.id('leyla'), 40, 'Yusuf''un sessizliği');
  insert into public.club_messages (club_id, user_id, club_book_id, page, body) values (tests.id('club'), tests.id('leyla'), cb, 40, 'Merhaba');
  perform tests.check(true, 'a member writes a note and a chat line');
  begin
    insert into public.club_messages (club_id, user_id, club_book_id, page, body) values (tests.id('club'), tests.id('leyla'), other, 1, 'x');
    perform tests.check(false, 'a chat line cannot point at another club''s book');
  exception when insufficient_privilege then
    perform tests.check(true, 'a chat line cannot point at another club''s book');
  end;
  begin
    insert into public.club_messages (club_id, user_id, page, body) values (tests.id('club'), tests.id('kerem'), 1, 'sahte');
    perform tests.check(false, 'nobody writes in another''s name');
  exception when insufficient_privilege then
    perform tests.check(true, 'nobody writes in another''s name');
  end;

  perform tests.act_as(tests.id('kerem'));
  delete from public.club_notes where user_id = tests.id('leyla');
  delete from public.club_messages where user_id = tests.id('leyla');
  perform tests.check(exists (select 1 from public.club_notes where user_id = tests.id('leyla')), 'the owner cannot delete leyla''s note');
  perform tests.check(exists (select 1 from public.club_messages where user_id = tests.id('leyla')), 'the owner cannot delete leyla''s line');

  perform tests.act_as(tests.id('metin'));
  perform tests.check(not exists (select 1 from public.club_notes where club_book_id = cb), 'a stranger does not read the notes');
  perform tests.check(not exists (select 1 from public.club_messages where club_id = tests.id('club')), 'a stranger does not read the chat');
  begin
    insert into public.club_notes (club_book_id, user_id, page, body) values (cb, tests.id('metin'), 1, 'x');
    perform tests.check(false, 'a stranger cannot write a note');
  exception when insufficient_privilege then
    perform tests.check(true, 'a stranger cannot write a note');
  end;
  begin
    insert into public.club_messages (club_id, user_id, page, body) values (tests.id('club'), tests.id('metin'), 1, 'x');
    perform tests.check(false, 'a stranger cannot write in the chat');
  exception when insufficient_privilege then
    perform tests.check(true, 'a stranger cannot write in the chat');
  end;
  execute 'reset role';
end $$;

-- Only the owner moves the club on; the book before counts as done.
do $$ begin
  perform tests.act_as(tests.id('leyla'));
  begin
    perform public.start_club_book(tests.id('club'), 'k2', null);
    perform tests.check(false, 'a member cannot pick the next book');
  exception when insufficient_privilege then
    perform tests.check(true, 'a member cannot pick the next book');
  end;
  update public.clubs set name = 'Ele geçirildi' where id = tests.id('club');
  perform tests.check((select name from public.clubs where id = tests.id('club')) = 'Salı okurları', 'a member cannot rename the club');

  perform tests.act_as(tests.id('kerem'));
  perform public.start_club_book(tests.id('club'), 'k2', current_date + 14);
  perform tests.check((select book_id from public.club_books where club_id = tests.id('club') and status = 'current') = 'k2',
                      'the owner starts the next book');
  perform tests.check((select status from public.club_books where club_id = tests.id('club') and book_id = 'k1') = 'done',
                      'the book before is done');
  perform tests.check((select count(*) from public.club_notes n join public.club_books b on b.id = n.club_book_id
                       where b.club_id = tests.id('club') and b.book_id = 'k1') = 1, 'the old book keeps its notes');
  execute 'reset role';
end $$;

-- Leaving: a member leaves, the owner cannot leave, only close; nobody removes the owner.
do $$ begin
  perform tests.act_as(tests.id('kerem'));
  delete from public.club_members where club_id = tests.id('club') and user_id = tests.id('kerem');
  perform tests.check(exists (select 1 from public.club_members where club_id = tests.id('club') and user_id = tests.id('kerem')),
                      'the owner cannot just leave');

  perform tests.act_as(tests.id('leyla'));
  delete from public.club_members where club_id = tests.id('club') and user_id = tests.id('kerem');
  perform tests.check(exists (select 1 from public.club_members where club_id = tests.id('club') and user_id = tests.id('kerem')),
                      'a member cannot remove the owner');
  delete from public.clubs where id = tests.id('club');
  perform tests.check(exists (select 1 from public.clubs where id = tests.id('club')), 'a member cannot close the club');
  delete from public.club_members where club_id = tests.id('club') and user_id = tests.id('leyla');
  perform tests.check(not exists (select 1 from public.clubs where id = tests.id('club')), 'after leaving, leyla no longer sees the club');
  execute 'reset role';
  perform tests.check(not exists (select 1 from public.club_members where club_id = tests.id('club') and user_id = tests.id('leyla')),
                      'leyla left');
  perform tests.check(exists (select 1 from public.club_messages where club_id = tests.id('club') and user_id = tests.id('leyla')),
                      'her lines stay for the others');
end $$;

-- A club holds 30 readers.
do $$
declare
  code text;
  i int;
begin
  select invite_code into code from public.clubs where id = tests.id('club');
  for i in 1..29 loop
    insert into public.club_members (club_id, user_id) values (tests.id('club'), tests.reader('dolu' || i));
  end loop;
  perform tests.act_as(tests.id('metin'));
  begin
    perform public.join_club(code);
    perform tests.check(false, 'the 31st reader is turned away');
  exception when raise_exception then
    perform tests.check(sqlerrm like '%full%', 'the 31st reader is turned away');
  end;
  execute 'reset role';
  delete from public.club_members where club_id = tests.id('club') and user_id in (select id from public.profiles where handle like 'dolu%');
end $$;

-- Closing: everything of the club goes, for everyone.
do $$ begin
  perform tests.act_as(tests.id('kerem'));
  delete from public.clubs where id = tests.id('club');
  execute 'reset role';
  perform tests.check(not exists (select 1 from public.clubs where id = tests.id('club')), 'the owner closes the club');
  perform tests.check(not exists (select 1 from public.club_members where club_id = tests.id('club')), 'its members go');
  perform tests.check(not exists (select 1 from public.club_books where club_id = tests.id('club')), 'its books go');
  perform tests.check(not exists (select 1 from public.club_messages where club_id = tests.id('club')), 'its chat goes');
end $$;
