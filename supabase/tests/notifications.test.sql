-- The notifications inbox. Runs once the draft is applied
-- (docs/taslak/bildirim_kutusu.sql).
--
-- mina and nur become friends; riza follows mina. Nobody has a phone, so
-- no push is sent, but the inbox is written all the same. mina and nur
-- share a club.

do $$
begin
  if to_regclass('public.notifications') is null then
    raise notice 'skip  notifications inbox is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['mina', 'nur', 'riza']) h;
  update public.profiles set name = initcap(handle) where id in (select id from tests.ids where handle in ('mina', 'nur', 'riza'));
  insert into public.books (id, title, pages) values ('n1', 'Saatleri Ayarlama Enstitüsü', 400) on conflict do nothing;
  insert into public.clubs (id, name, owner) values ('00000000-0000-0000-0000-0000000000b8', 'Cuma okurları', tests.id('mina'));
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-0000000000b8', tests.id('mina'), 'owner'),
    ('00000000-0000-0000-0000-0000000000b8', tests.id('nur'), 'member');
end;
$$;

-- Follows: the first says who, the second says they are friends now.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mina') then return; end if;
  perform tests.follow(tests.id('mina'), tests.id('nur'));
  perform tests.follow(tests.id('nur'), tests.id('mina'));
  perform tests.follow(tests.id('riza'), tests.id('mina'));
  perform tests.check(
    (select body from public.notifications where recipient = tests.id('nur') and kind = 'follow') like 'Sen de takip edersen%',
    'nur hears mina followed her');
  perform tests.check(
    (select body from public.notifications where recipient = tests.id('mina') and actor = tests.id('nur')) = 'Artık arkadaşsınız.',
    'mina hears they are friends now');
  perform tests.check(
    (select title from public.notifications where recipient = tests.id('mina') and actor = tests.id('riza')) = 'Riza seni takip etmeye başladı',
    'saying who');
  -- Undone and done again: said once.
  delete from public.follows where follower = tests.id('nur') and followee = tests.id('mina');
  perform tests.follow(tests.id('nur'), tests.id('mina'));
  perform tests.check(
    (select count(*) from public.notifications where recipient = tests.id('mina') and actor = tests.id('nur')) = 1,
    'a follow done twice is said once');
end $$;

-- Without a phone, a post-it still reaches the inbox; the chat does not.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mina') then return; end if;
  insert into public.postits (from_user, to_user, book_id, body) values (tests.id('nur'), tests.id('mina'), 'n1', 'Şu sayfaya bak');
  insert into public.club_messages (club_id, user_id, body) values ('00000000-0000-0000-0000-0000000000b8', tests.id('nur'), 'Cuma görüşürüz');
  perform tests.check(
    (select path from public.notifications where recipient = tests.id('mina') and kind = 'postit') = '/book/n1',
    'the post-it is in mina''s inbox, opening the book');
  perform tests.check((select count(*) from public.push_outbox where recipient = tests.id('mina')) = 0, 'and no push is sent without a phone');
  perform tests.check(
    (select count(*) from public.notifications where recipient = tests.id('mina') and actor = tests.id('nur')) = 2,
    'the chat message is not in the inbox');
end $$;

-- Each reader sees only their own, and only marks them read.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mina') then return; end if;
  perform tests.act_as(tests.id('nur'));
  perform tests.check((select count(*) from public.notifications) = 1, 'nur sees only her own');
  perform tests.act_as(tests.id('mina'));
  perform tests.check((select count(*) from public.notifications where read_at is null) = 3, 'mina has three unread');
  begin
    update public.notifications set read_at = now();
    perform tests.check(false, 'nobody writes the inbox directly');
  exception when insufficient_privilege then
    perform tests.check(true, 'nobody writes the inbox directly');
  end;
  begin
    insert into public.notifications (recipient, kind, title, body) values (tests.id('nur'), 'follow', 'x', 'y');
    perform tests.check(false, 'nobody writes into someone''s inbox');
  exception when insufficient_privilege then
    perform tests.check(true, 'nobody writes into someone''s inbox');
  end;
  perform public.read_notifications();
  perform tests.check((select count(*) from public.notifications where read_at is null) = 0, 'read_notifications marks them read');
  execute 'reset role';
  perform tests.check(
    (select count(*) from public.notifications where recipient = tests.id('nur') and read_at is null) = 1,
    'and leaves nur''s alone');
end $$;

-- A block hides what was written and stops what comes.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mina') then return; end if;
  perform tests.act_as(tests.id('mina'));
  insert into public.blocks (blocked) values (tests.id('riza'));
  perform tests.check(
    (select count(*) from public.notifications where actor = tests.id('riza')) = 0,
    'riza''s follow is gone from mina''s inbox');
  execute 'reset role';
  insert into public.postits (from_user, to_user, book_id, body) values (tests.id('riza'), tests.id('mina'), 'n1', 'Merhaba');
  perform tests.check(
    (select count(*) from public.notifications where recipient = tests.id('mina') and kind = 'postit' and actor = tests.id('riza')) = 0,
    'nothing new from riza is written');
end $$;
