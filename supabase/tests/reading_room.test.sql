-- The club reading room. Runs once the draft is applied
-- (docs/taslak/okuma_odasi.sql).
--
-- nil, onur and pinar are in a club; selin is not. pinar has a phone.
-- onur blocked nil.

do $$
begin
  if to_regclass('public.room_sessions') is null then
    raise notice 'skip  reading room is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['nil', 'onur', 'pinar', 'selin']) h;
  update public.profiles set name = initcap(handle) where id in (select id from tests.ids where handle in ('nil', 'onur', 'pinar', 'selin'));
  insert into public.books (id, title, pages) values ('r1', 'Kürk Mantolu Madonna', 160) on conflict do nothing;
  insert into public.clubs (id, name, owner) values ('00000000-0000-0000-0000-0000000000a7', 'Pazar kafesi', tests.id('nil'));
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-0000000000a7', tests.id('nil'), 'owner'),
    ('00000000-0000-0000-0000-0000000000a7', tests.id('onur'), 'member'),
    ('00000000-0000-0000-0000-0000000000a7', tests.id('pinar'), 'member');
  perform tests.act_as(tests.id('pinar'));
  perform public.register_push_token('ExponentPushToken[pinar]', 'ios');
  execute 'reset role';
  insert into public.blocks (blocker, blocked) values (tests.id('onur'), tests.id('nil'));
end;
$$;

-- Avatars: only well-formed ones are kept.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'nil') then return; end if;
  perform tests.act_as(tests.id('nil'));
  update public.profiles set avatar = '{"body":"woman","hair":"#22201f","sweater":"#7a2433","trousers":"#26324f","eyes":"#3b2618","lips":"#c9756b"}'
  where id = tests.id('nil');
  perform tests.check((select avatar ->> 'body' from public.profiles where id = tests.id('nil')) = 'woman', 'a reader saves an avatar');
  begin
    update public.profiles set avatar = '{"body":"cat","hair":"red"}' where id = tests.id('nil');
    perform tests.check(false, 'a made-up avatar is refused');
  exception when check_violation then
    perform tests.check(true, 'a made-up avatar is refused');
  end;
  execute 'reset role';
end $$;

-- Only members sit down; the first one in tells the others.
do $$
declare
  s record;
begin
  if not exists (select 1 from tests.ids where handle = 'nil') then return; end if;
  perform tests.act_as(tests.id('selin'));
  begin
    perform public.enter_room('00000000-0000-0000-0000-0000000000a7', 'long-2', 'r1', current_date);
    perform tests.check(false, 'a stranger cannot sit down');
  exception when insufficient_privilege then
    perform tests.check(true, 'a stranger cannot sit down');
  end;
  perform tests.act_as(tests.id('nil'));
  s := public.enter_room('00000000-0000-0000-0000-0000000000a7', 'long-2', 'r1', current_date);
  perform tests.check(s.seat = 'long-2' and s.ended_at is null, 'nil sits down');
  execute 'reset role';
  perform tests.check((select count(*) from public.push_outbox where kind = 'room') = 1, 'the first one in sends one push');
  perform tests.check((select recipient from public.push_outbox where kind = 'room') = tests.id('pinar'), 'to pinar, who has a phone');
  perform tests.check((select body from public.push_outbox where kind = 'room') like 'Nil okuma odasında%', 'saying who is there');
end $$;

-- A taken chair, a second reader, no second push.
do $$
declare
  s record;
begin
  if not exists (select 1 from tests.ids where handle = 'nil') then return; end if;
  perform tests.act_as(tests.id('pinar'));
  begin
    perform public.enter_room('00000000-0000-0000-0000-0000000000a7', 'long-2', 'r1', current_date);
    perform tests.check(false, 'a taken chair is refused');
  exception when unique_violation then
    perform tests.check(true, 'a taken chair is refused');
  end;
  s := public.enter_room('00000000-0000-0000-0000-0000000000a7', 'long-3', 'r1', current_date);
  perform tests.check(s.seat = 'long-3', 'pinar sits at the next chair');
  perform tests.check((select count(*) from public.room_sessions where ended_at is null) = 2, 'pinar sees both readers');
  s := public.move_room_seat('arm-1');
  perform tests.check(s.seat = 'arm-1', 'pinar moves to an armchair');
  execute 'reset role';
  perform tests.check((select count(*) from public.push_outbox where kind = 'room') = 1, 'the second one in sends nothing');
end $$;

-- Who sees the room.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'nil') then return; end if;
  perform tests.act_as(tests.id('selin'));
  perform tests.check((select count(*) from public.room_sessions) = 0, 'strangers see nobody');
  perform tests.act_as(tests.id('onur'));
  perform tests.check((select count(*) from public.room_sessions) = 1, 'onur does not see nil, whom he blocked');
  begin
    update public.room_sessions set seat = 'x' where user_id = tests.id('pinar');
    perform tests.check(false, 'nobody writes the room directly');
  exception when insufficient_privilege then
    perform tests.check(true, 'nobody writes the room directly');
  end;
  execute 'reset role';
end $$;

-- A break does not count; leaving writes the time read.
do $$
declare
  got int;
begin
  if not exists (select 1 from tests.ids where handle = 'nil') then return; end if;
  update public.room_sessions set started_at = now() - interval '40 minutes', paused_seconds = 600
  where user_id = tests.id('nil') and ended_at is null;
  perform tests.act_as(tests.id('nil'));
  got := public.leave_room();
  perform tests.check(got = 30, 'forty minutes with a ten-minute break is thirty read (' || got || ')');
  perform tests.check(public.leave_room() is null, 'leaving twice does nothing');
  perform tests.check(
    (select minutes from public.reading_sessions where user_id = tests.id('nil') and book_id = 'r1') = 30,
    'the thirty minutes count as reading');
  execute 'reset role';
end $$;

-- A forgotten sitting ends when it was asked about.
do $$
declare
  s record;
begin
  if not exists (select 1 from tests.ids where handle = 'nil') then return; end if;
  update public.room_sessions set started_at = now() - interval '5 hours', confirmed_at = now() - interval '3 hours'
  where user_id = tests.id('pinar') and ended_at is null;
  perform tests.act_as(tests.id('pinar'));
  s := public.my_room_session();
  perform tests.check(s.id is null, 'pinar''s forgotten sitting is closed');
  perform tests.check(
    (select minutes from public.room_sessions where user_id = tests.id('pinar')) = 240,
    'counted up to the question: four hours');
  s := public.enter_room('00000000-0000-0000-0000-0000000000a7', 'long-2', 'r1', current_date);
  s := public.still_reading();
  perform tests.check(s.confirmed_at > now() - interval '1 minute', 'still reading keeps her in');
  s := public.pause_room(true);
  perform tests.check(s.paused_at is not null, 'a break starts');
  s := public.pause_room(false);
  perform tests.check(s.paused_at is null, 'and ends');
  execute 'reset role';
end $$;
