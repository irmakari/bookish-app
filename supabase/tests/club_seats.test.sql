-- A club's own member limit (20261207050000_kulup_uye_siniri.sql), with
-- create_club as it stands since 20261211000000_acik_kulupler.sql and
-- 20261211050000_kulup_limiti.sql: seats and openness both have defaults.
--
-- csela founds a club of three; csmert and csnur join; csoya finds it full.
--
-- This file never skips: every migration it needs is in supabase/migrations.
-- If create_club changes shape again, it fails here instead of going quiet.

do $$
declare
  club uuid;
begin
  if to_regprocedure('public.create_club(text, text, text, text, date, int, boolean)') is null then
    raise exception 'club_seats: create_club(text, text, text, text, date, int, boolean) is missing';
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['csela', 'csmert', 'csnur', 'csoya']) h;
  insert into public.books (id, title, pages) values ('cs1', 'Üç Kişilik Kitap', 150) on conflict do nothing;
  perform tests.act_as(tests.id('csela'));
  club := public.create_club('Üçler', '', '#2F4A3A', 'cs1', null, 3);
  execute 'reset role';
  insert into tests.ids values ('csclub', club);
end;
$$;

do $$
declare
  code text;
  p record;
  old uuid;
begin
  select invite_code into code from public.clubs where id = tests.id('csclub');
  perform tests.check((select max_members from public.clubs where id = tests.id('csclub')) = 3, 'the founder sets the limit');

  perform tests.act_as(tests.id('csmert'));
  select * into p from public.club_preview(code);
  perform tests.check(p.seats = 3 and p.members = 1, 'the invite shows the limit');
  perform public.join_club(code);
  execute 'reset role';
  perform tests.act_as(tests.id('csnur'));
  perform public.join_club(code);
  execute 'reset role';

  perform tests.act_as(tests.id('csoya'));
  begin
    perform public.join_club(code);
    perform tests.check(false, 'a full club takes nobody else');
  exception when raise_exception then
    perform tests.check(sqlerrm = 'The club is full', 'a full club takes nobody else');
  end;
  execute 'reset role';

  -- Someone already in comes back in, full or not.
  perform tests.act_as(tests.id('csnur'));
  perform tests.check(public.join_club(code) = tests.id('csclub'), 'a member is let back in when it is full');
  execute 'reset role';

  -- The owner raises it; only they may.
  perform tests.act_as(tests.id('csmert'));
  update public.clubs set max_members = 10 where id = tests.id('csclub');
  execute 'reset role';
  perform tests.check((select max_members from public.clubs where id = tests.id('csclub')) = 3, 'a member does not change the limit');
  perform tests.act_as(tests.id('csela'));
  update public.clubs set max_members = 4 where id = tests.id('csclub');
  execute 'reset role';
  perform tests.act_as(tests.id('csoya'));
  perform tests.check(public.join_club(code) = tests.id('csclub'), 'a raised limit lets the next reader in');
  execute 'reset role';

  perform tests.act_as(tests.id('csela'));
  begin
    update public.clubs set max_members = 31 where id = tests.id('csclub');
    perform tests.check(false, 'no club holds more than 30');
  exception when check_violation then
    perform tests.check(true, 'no club holds more than 30');
  end;
  execute 'reset role';

  -- Five arguments, as old app versions send them: a club of 30.
  perform tests.act_as(tests.id('csmert'));
  old := public.create_club('Eski', '', '#2F4A3A', 'cs1', null);
  execute 'reset role';
  perform tests.check((select max_members from public.clubs where id = old) = 30, 'an old app still founds a club of 30');
  perform tests.check(not (select is_public from public.clubs where id = old), 'an old app founds a club for the invited only');
end;
$$;
