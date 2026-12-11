-- Ölçüm: geldiği günler, olaylar ve yöneticinin gördüğü sayılar. Runs once
-- docs/taslak/olcum.sql is applied.
--
-- ms_okur is a reader, ms_yonetici an admin.

do $$
begin
  if to_regclass('public.user_days') is null then
    raise notice 'skip  ölçüm is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['ms_okur', 'ms_yonetici']) h;
  insert into public.admins (user_id) values (tests.id('ms_yonetici'));
end;
$$;

-- Days
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'ms_okur') then return; end if;
  perform tests.act_as(tests.id('ms_okur'));
  perform public.mark_seen();
  perform public.mark_seen();
  execute 'reset role';
  perform tests.check((select count(*) from public.user_days where user_id = tests.id('ms_okur')) = 1,
    'opening the app twice in a day is one day');
  perform tests.check((select day from public.user_days where user_id = tests.id('ms_okur')) = private.today_here(),
    'the day is today in Istanbul');
  perform tests.check(exists (select 1 from public.user_activity where user_id = tests.id('ms_okur')),
    'last seen is still kept');

  perform tests.act_as(tests.id('ms_okur'));
  begin
    perform count(*) from public.user_days; ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'a reader cannot read the days');
  begin
    insert into public.user_days values (tests.id('ms_okur'), '2026-01-01'); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'nor write days of their own');
end $$;
rollback;

-- Events
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'ms_okur') then return; end if;
  perform tests.act_as(tests.id('ms_okur'));
  perform public.track('shelf_full', '{"made_room": true}');
  perform public.track('unknown_event');
  perform public.track('decor_limit', jsonb_build_object('big', repeat('x', 1000)));
  execute 'reset role';
  perform tests.check((select count(*) from public.events where user_id = tests.id('ms_okur')) = 1,
    'a known event is kept; an unknown one or a big one is skipped');
  perform tests.check((select props->>'made_room' from public.events where user_id = tests.id('ms_okur')) = 'true',
    'with its details');

  perform tests.act_as(tests.id('ms_okur'));
  for n in 1..70 loop perform public.track('shelf_swap'); end loop;
  execute 'reset role';
  perform tests.check((select count(*) from public.events where user_id = tests.id('ms_okur')) = 60,
    'at most 60 events an hour from one reader');

  perform tests.act_as(tests.id('ms_okur'));
  begin
    perform count(*) from public.events; ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'a reader cannot read events');
  begin
    insert into public.events (user_id, name) values (tests.id('ms_okur'), 'shelf_full'); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'nor write them except through track');
end $$;
rollback;

-- What the admin sees
begin;
do $$
declare r record;
begin
  if not exists (select 1 from tests.ids where handle = 'ms_okur') then return; end if;
  -- ms_okur joined ten days ago and came back the next day and a week later.
  update auth.users set created_at = now() - interval '10 days' where id = tests.id('ms_okur');
  insert into public.user_days (user_id, day) values
    (tests.id('ms_okur'), private.today_here() - 10),
    (tests.id('ms_okur'), private.today_here() - 9),
    (tests.id('ms_okur'), private.today_here() - 3);
  insert into public.events (user_id, name) values (tests.id('ms_okur'), 'postit_limit'), (tests.id('ms_okur'), 'postit_limit');

  perform tests.act_as(tests.id('ms_okur'));
  perform tests.check(not exists (select 1 from public.admin_retention()), 'a reader sees no retention');
  perform tests.check(not exists (select 1 from public.admin_daily_readers()), 'nor daily readers');
  perform tests.check(not exists (select 1 from public.admin_event_counts()), 'nor events');

  perform tests.act_as(tests.id('ms_yonetici'));
  select * into r from public.admin_retention() where after_days = 1;
  perform tests.check(r.returned >= 1 and r.eligible >= r.returned, 'D1 counts ms_okur coming back the next day');
  select * into r from public.admin_retention() where after_days = 7;
  perform tests.check(r.returned >= 1, 'D7 counts ms_okur a week later');
  select * into r from public.admin_retention() where after_days = 30;
  perform tests.check(r.eligible = 0, 'nobody has been around 30 days yet');
  perform tests.check((select count(*) from public.admin_daily_readers(30)) = 30, 'thirty days of daily readers');
  perform tests.check((select readers from public.admin_daily_readers(30) where day = private.today_here() - 3) = 1,
    'one reader three days ago');
  select * into r from public.admin_event_counts() where name = 'postit_limit';
  perform tests.check(r.times = 2 and r.readers = 1, 'two post-it limits from one reader');
end $$;
rollback;
