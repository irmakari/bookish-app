-- The reader's language for texts the database writes. Runs once the draft
-- is applied (docs/taslak/dil.sql).
--
-- lale reads in Turkish, lena in English; they are friends and share a club.
-- Both have phones, so pushes are written as well as the inbox. Everything
-- runs in one transaction that is rolled back, so the other tests, which
-- count the outbox and the inbox, do not see these rows.

begin;

do $$
begin
  if to_regclass('private.phrases') is null then
    raise notice 'skip  reader language is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['lale', 'lena', 'lior']) h;
  update public.profiles set name = initcap(handle) where id in (select id from tests.ids where handle in ('lale', 'lena', 'lior'));
  perform tests.friends(tests.id('lale'), tests.id('lena'));
  insert into public.books (id, title, pages) values ('l1', 'Aylak Adam', 200) on conflict do nothing;
  insert into public.user_books (user_id, book_id, status) values
    (tests.id('lale'), 'l1', 'reading'), (tests.id('lena'), 'l1', 'reading');
  insert into public.clubs (id, name, owner) values ('00000000-0000-0000-0000-0000000000c3', 'Pazar okurları', tests.id('lale'));
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-0000000000c3', tests.id('lale'), 'owner'),
    ('00000000-0000-0000-0000-0000000000c3', tests.id('lena'), 'member');
end;
$$;

-- Everyone starts in Turkish; a reader changes only their own language,
-- and only to one the app knows.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'lena') then return; end if;
  perform tests.check((select language from public.profiles where id = tests.id('lena')) = 'tr', 'a new reader starts in Turkish');
  perform tests.act_as(tests.id('lena'));
  update public.profiles set language = 'en' where id = tests.id('lena');
  update public.profiles set language = 'en' where id = tests.id('lale');
  begin
    update public.profiles set language = 'de' where id = tests.id('lena');
    perform tests.check(false, 'only tr and en are taken');
  exception when check_violation then
    perform tests.check(true, 'only tr and en are taken');
  end;
  perform public.register_push_token('ExponentPushToken[lena]', 'ios');
  perform tests.act_as(tests.id('lale'));
  perform public.register_push_token('ExponentPushToken[lale]', 'ios');
  execute 'reset role';
  perform tests.check((select language from public.profiles where id = tests.id('lena')) = 'en', 'lena reads in English');
  perform tests.check((select language from public.profiles where id = tests.id('lale')) = 'tr', 'nobody changes someone else''s language');
end $$;

-- A post-it each way: the Turkish text is what it always was, the English
-- one is in English, in the push and in the inbox alike.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'lena') then return; end if;
  insert into public.postits (from_user, to_user, book_id, body) values (tests.id('lena'), tests.id('lale'), 'l1', 'Bak');
  insert into public.postits (from_user, to_user, book_id, body) values (tests.id('lale'), tests.id('lena'), 'l1', 'Look');
  perform tests.check(
    (select title || ' / ' || body from public.push_outbox where recipient = tests.id('lale') and kind = 'postit')
      = 'Lena sana bir post-it bıraktı / “Aylak Adam” kitabında',
    'the Turkish post-it push is unchanged');
  perform tests.check(
    (select title || ' / ' || body from public.push_outbox where recipient = tests.id('lena') and kind = 'postit')
      = 'Lale left you a post-it / In “Aylak Adam”',
    'the English post-it push is in English');
  perform tests.check(
    (select title from public.notifications where recipient = tests.id('lena') and kind = 'postit') = 'Lale left you a post-it',
    'and so is the inbox');
end $$;

-- A shared note says its page in each reader's words.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'lena') then return; end if;
  insert into public.notes (user_id, book_id, page, body, shared) values (tests.id('lale'), 'l1', 42, 'gizli', true);
  insert into public.notes (user_id, book_id, page, body, shared) values (tests.id('lena'), 'l1', 77, 'secret', true);
  perform tests.check(
    (select body from public.push_outbox where recipient = tests.id('lena') and kind = 'note')
      = '“Aylak Adam”: it opens when you reach page 42.',
    'the English note push names the page');
  perform tests.check(
    (select body from public.push_outbox where recipient = tests.id('lale') and kind = 'note')
      = '“Aylak Adam”, 77. sayfaya gelince açılır.',
    'the Turkish note push is unchanged');
end $$;

-- Follows (inbox only): lior follows lena now that she reads in English;
-- lale and lena's follows were written while both were in Turkish.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'lena') then return; end if;
  perform tests.follow(tests.id('lior'), tests.id('lena'));
  perform tests.check(
    (select title || ' / ' || body from public.notifications where recipient = tests.id('lena') and actor = tests.id('lior'))
      = 'Lior started following you / Follow them back and you’ll be friends.',
    'a follow is said in English');
  perform tests.check(
    (select body from public.notifications where recipient = tests.id('lale') and kind = 'follow') = 'Artık arkadaşsınız.',
    'and in Turkish as before');
end $$;

-- The reading room: lena hears lale is in, in English.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'lena') then return; end if;
  perform tests.act_as(tests.id('lale'));
  perform public.enter_room('00000000-0000-0000-0000-0000000000c3', 'long-2', 'l1', current_date);
  execute 'reset role';
  perform tests.check(
    (select body from public.push_outbox where recipient = tests.id('lena') and kind = 'room')
      = 'Lale is in the reading room. Come and sit with them.',
    'the room push is in English');
end $$;

-- A phrase missing in English falls back to Turkish.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'lena') then return; end if;
  insert into private.phrases (key, language, template) values ('only_tr', 'tr', 'Merhaba %1$s');
  perform tests.check(private.phrase(tests.id('lena'), 'only_tr', 'Lena') = 'Merhaba Lena', 'a missing English phrase falls back to Turkish');
  delete from private.phrases where key = 'only_tr';
end $$;

-- Readers cannot call the helper.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'lena') then return; end if;
  perform tests.act_as(tests.id('lena'));
  begin
    perform private.phrase(tests.id('lena'), 'a_book');
    perform tests.check(false, 'readers cannot call private.phrase');
  exception when insufficient_privilege then
    perform tests.check(true, 'readers cannot call private.phrase');
  end;
end $$;
rollback;
