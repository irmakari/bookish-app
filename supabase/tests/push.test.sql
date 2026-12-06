-- Push notifications. Runs once the draft is applied
-- (docs/taslak/push_bildirimleri.sql).
--
-- umut and vera are friends, both with phones. yusuf is umut's friend with
-- no phone. zeynep has a phone but blocked umut. A club has umut and vera.

do $$
begin
  if to_regclass('public.push_outbox') is null then
    raise notice 'skip  push notifications are not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['umut', 'vera', 'yusuf', 'zeynep']) h;
  update public.profiles set name = initcap(handle) where id in (select id from tests.ids where handle in ('umut', 'vera', 'yusuf', 'zeynep'));
  perform tests.friends(tests.id('umut'), tests.id('vera'));
  perform tests.friends(tests.id('umut'), tests.id('yusuf'));
  perform tests.friends(tests.id('umut'), tests.id('zeynep'));
  insert into public.books (id, title, pages) values ('p1', 'Tutunamayanlar', 724) on conflict do nothing;
  insert into public.user_books (user_id, book_id, status) values
    (tests.id('vera'), 'p1', 'reading'), (tests.id('yusuf'), 'p1', 'reading'), (tests.id('zeynep'), 'p1', 'reading');
  insert into public.clubs (id, name, owner) values ('00000000-0000-0000-0000-0000000000e1', 'Salı okurları', tests.id('umut'));
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-0000000000e1', tests.id('umut'), 'owner'),
    ('00000000-0000-0000-0000-0000000000e1', tests.id('vera'), 'member');
end;
$$;

-- Phones register, and a phone moves to whoever signs in on it.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  perform tests.act_as(tests.id('umut'));
  perform public.register_push_token('ExponentPushToken[umut]', 'ios');
  perform tests.act_as(tests.id('vera'));
  perform public.register_push_token('ExponentPushToken[vera]', 'ios');
  perform public.register_push_token('ExponentPushToken[shared]', 'ios');
  perform tests.act_as(tests.id('zeynep'));
  perform public.register_push_token('ExponentPushToken[shared]', 'ios');
  perform public.register_push_token('ExponentPushToken[zeynep]', 'ios');
  perform tests.check((select count(*) from public.push_tokens) = 2, 'zeynep sees only her two phones');
  perform tests.act_as(tests.id('vera'));
  perform tests.check((select array_agg(token) from public.push_tokens) = array['ExponentPushToken[vera]'], 'the shared phone moved to zeynep');
  begin
    insert into public.push_tokens (token, user_id, platform) values ('ExponentPushToken[fake]', tests.id('umut'), 'ios');
    perform tests.check(false, 'nobody writes a phone for someone else');
  exception when insufficient_privilege then
    perform tests.check(true, 'nobody writes a phone for someone else');
  end;
  execute 'reset role';
end $$;

begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  perform tests.act_as(tests.id('vera'));
  begin
    perform count(*) from public.push_outbox;
    perform tests.check(false, 'readers cannot read the outbox');
  exception when insufficient_privilege then
    perform tests.check(true, 'readers cannot read the outbox');
  end;
  begin
    perform public.claim_push_outbox(10);
    perform tests.check(false, 'readers cannot claim the outbox');
  exception when insufficient_privilege then
    perform tests.check(true, 'readers cannot claim the outbox');
  end;
end $$;
rollback;

-- zeynep blocks umut.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  perform tests.act_as(tests.id('zeynep'));
  insert into public.blocks (blocked) values (tests.id('umut'));
  execute 'reset role';
end $$;

-- umut shares a note on the book: vera gets it; yusuf has no phone; zeynep blocked him.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  perform tests.act_as(tests.id('umut'));
  insert into public.notes (user_id, book_id, page, body, shared) values (tests.id('umut'), 'p1', 120, 'gizli', true);
  execute 'reset role';
  perform tests.check((select count(*) from public.push_outbox where kind = 'note') = 1, 'a shared note reaches one friend');
  perform tests.check((select recipient from public.push_outbox where kind = 'note') = tests.id('vera'), 'and it is vera');
  perform tests.check((select body from public.push_outbox where kind = 'note') not like '%gizli%', 'the note''s words are not in it');
  perform tests.check((select body from public.push_outbox where kind = 'note') like '%120. sayfa%', 'only its page');
end $$;

-- A note kept private sends nothing.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  perform tests.act_as(tests.id('umut'));
  insert into public.notes (user_id, book_id, page, body, shared) values (tests.id('umut'), 'p1', 10, 'kendime', false);
  execute 'reset role';
  perform tests.check((select count(*) from public.push_outbox where kind = 'note') = 1, 'a private note sends nothing');
end $$;

-- Old notes shared all at once from the legacy question send nothing.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  insert into public.notes (user_id, book_id, page, body, shared, legacy) values (tests.id('umut'), 'p1', 300, 'eski', false, true);
  perform tests.act_as(tests.id('umut'));
  update public.notes set shared = true, legacy = false where user_id = tests.id('umut') and legacy;
  execute 'reset role';
  perform tests.check((select count(*) from public.push_outbox where kind = 'note') = 1, 'sharing old notes in bulk sends nothing');
end $$;

-- A post-it for vera; none for zeynep, who blocked umut.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  insert into public.postits (from_user, to_user, book_id, body) values
    (tests.id('umut'), tests.id('vera'), 'p1', 'oku bunu'),
    (tests.id('umut'), tests.id('zeynep'), 'p1', 'oku bunu');
  perform tests.check((select count(*) from public.push_outbox where kind = 'postit') = 1, 'a post-it reaches vera only');
  perform tests.check((select title from public.push_outbox where kind = 'postit') = 'Umut sana bir post-it bıraktı', 'with who left it');
end $$;

-- Club chat: three quick messages make one notification.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  insert into public.club_messages (club_id, user_id, body) values
    ('00000000-0000-0000-0000-0000000000e1', tests.id('umut'), 'selam'),
    ('00000000-0000-0000-0000-0000000000e1', tests.id('umut'), 'bu akşam?'),
    ('00000000-0000-0000-0000-0000000000e1', tests.id('umut'), 'saat 9');
  perform tests.check((select count(*) from public.push_outbox where kind = 'chat') = 1, 'a busy chat sends one');
  perform tests.check((select recipient from public.push_outbox where kind = 'chat') = tests.id('vera'), 'to vera, not to umut himself');
  perform tests.check((select body from public.push_outbox where kind = 'chat') = 'Umut: selam', 'the first message shows');
end $$;

-- vera turns chat off: nothing more.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  update public.profiles set notify_chat = false where id = tests.id('vera');
  update public.push_outbox set created_at = now() - interval '10 minutes' where kind = 'chat';
  insert into public.club_messages (club_id, user_id, body) values ('00000000-0000-0000-0000-0000000000e1', tests.id('umut'), 'kimse yok mu');
  perform tests.check((select count(*) from public.push_outbox where kind = 'chat') = 1, 'chat switched off sends nothing');
end $$;

-- Challenges: an invite, then joining.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  insert into public.challenges (id, title, kind, target, starts_on, ends_on, owner) values
    ('00000000-0000-0000-0000-0000000000f1', 'Kış okumaları', 'books', 4, current_date, current_date + 20, tests.id('umut'));
  insert into public.challenge_members (challenge_id, user_id) values ('00000000-0000-0000-0000-0000000000f1', tests.id('umut'));
  perform tests.check(not exists (select 1 from public.push_outbox where kind = 'joined'), 'the maker joining sends nothing');
  perform tests.act_as(tests.id('umut'));
  perform public.invite_to_challenge('00000000-0000-0000-0000-0000000000f1', array[tests.id('vera')]);
  perform tests.act_as(tests.id('vera'));
  perform public.accept_challenge_invite('00000000-0000-0000-0000-0000000000f1');
  execute 'reset role';
  perform tests.check((select recipient from public.push_outbox where kind = 'invite') = tests.id('vera'), 'vera gets the invite');
  perform tests.check((select title from public.push_outbox where kind = 'invite') = 'Umut seni meydan okumaya çağırdı', 'saying who asked');
  perform tests.check((select recipient from public.push_outbox where kind = 'joined') = tests.id('umut'), 'umut hears vera joined');
end $$;

-- Sending: each row once, with its phones.
do $$
declare
  first int;
  again int;
begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  execute 'set local role service_role';
  select count(*) into first from public.claim_push_outbox(100);
  select count(*) into again from public.claim_push_outbox(100);
  execute 'reset role';
  perform tests.check(first = 5, 'the sender takes all five waiting (took ' || first || ')');
  perform tests.check(again = 0, 'and none twice');
end $$;

do $$ begin
  if not exists (select 1 from tests.ids where handle = 'umut') then return; end if;
  insert into public.books (id, title, pages) values ('p2', 'Saatleri Ayarlama Enstitüsü', 400) on conflict do nothing;
  insert into public.postits (from_user, to_user, book_id, body) values (tests.id('umut'), tests.id('vera'), 'p2', 'bir daha');
  perform tests.check(
    (select tokens from public.claim_push_outbox(10)) = array['ExponentPushToken[vera]'],
    'a row comes with its reader''s phones');
end $$;
