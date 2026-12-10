-- Open clubs and the joined / left lines (20261211000000_acik_kulupler.sql).
--
-- okaan founds an open club of three and an invite-only one; okbora joins the
-- open one from the list, okcan leaves it again, okdeniz is blocked by okaan
-- and never sees it; okemre, a hidden admin, founds an open club nobody sees.

do $$
declare
  club uuid;
begin
  if to_regprocedure('public.open_clubs()') is null then
    raise notice 'skip  open clubs are not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['okaan', 'okbora', 'okcan', 'okdeniz', 'okemre', 'okfatma']) h;
  insert into public.admins (user_id) values (tests.id('okemre'));
  -- okbora has a phone, so a line that did send a push would show.
  insert into public.push_tokens (token, user_id, platform) values ('ExponentPushToken[okbora]', tests.id('okbora'), 'ios');
  insert into public.books (id, title, pages) values ('ok1', 'Açık Kitap', 200) on conflict do nothing;

  perform tests.act_as(tests.id('okaan'));
  club := public.create_club('Açıklar', 'Herkes gelsin', '#2F4A3A', 'ok1', null, 3, true);
  execute 'reset role';
  insert into tests.ids values ('okopen', club);
  perform tests.act_as(tests.id('okaan'));
  club := public.create_club('Kapalılar', '', '#2F4A3A', 'ok1', null);
  insert into public.blocks (blocked) values (tests.id('okdeniz'));
  execute 'reset role';
  insert into tests.ids values ('okclosed', club);

  perform tests.act_as(tests.id('okemre'));
  club := public.create_club('Gizli', '', '#2F4A3A', 'ok1', null, 30, true);
  execute 'reset role';
  insert into tests.ids values ('okhidden', club);
end;
$$;

do $$
declare
  listed uuid[];
  row record;
  code text;
begin
  if to_regprocedure('public.open_clubs()') is null then
    return;
  end if;
  perform tests.check((select is_public from public.clubs where id = tests.id('okopen')), 'a club can be founded open');
  perform tests.check(not (select is_public from public.clubs where id = tests.id('okclosed')), 'old callers still found invite-only clubs');
  perform tests.check(not exists (select 1 from public.club_messages where club_id = tests.id('okopen')),
    'the founder taking their seat writes no line');

  -- okbora sees the open club only, with what it shows before joining.
  perform tests.act_as(tests.id('okbora'));
  select array_agg(id) into listed from public.open_clubs();
  perform tests.check(listed = array[tests.id('okopen')], 'only the open club is listed (not the closed nor the admin''s)');
  select * into row from public.open_clubs();
  perform tests.check(row.members = 1 and row.seats = 3 and row.book_id = 'ok1' and row.about = 'Herkes gelsin',
    'the list shows the book and the seats');
  perform tests.check(not exists (select 1 from public.clubs where id = tests.id('okopen')),
    'listing it does not open the club itself');
  perform tests.check(public.join_open_club(tests.id('okopen')) = tests.id('okopen'), 'joins without the code');
  perform tests.check(not exists (select 1 from public.open_clubs()), 'a club one is in is not listed');
  perform tests.check(exists (select 1 from public.club_messages where club_id = tests.id('okopen')),
    'a member reads the chat after joining');
  execute 'reset role';

  perform tests.check(
    (select count(*) from public.club_messages where club_id = tests.id('okopen') and kind = 'joined' and user_id = tests.id('okbora')) = 1,
    'joining writes a joined line');
  perform tests.check(
    (select count(*) from public.push_outbox where kind = 'chat') = 0,
    'the joined line sends no notification');
  perform tests.act_as(tests.id('okaan'));
  insert into public.club_messages (club_id, user_id, body) values (tests.id('okopen'), tests.id('okaan'), 'Hoş geldin');
  execute 'reset role';
  perform tests.check(
    (select count(*) from public.push_outbox where kind = 'chat' and recipient = tests.id('okbora')) = 1,
    'while a message still does');

  -- Invite-only stays closed to the list and to the open way in.
  perform tests.act_as(tests.id('okcan'));
  begin
    perform public.join_open_club(tests.id('okclosed'));
    perform tests.check(false, 'an invite-only club needs its code');
  exception when no_data_found then
    perform tests.check(true, 'an invite-only club needs its code');
  end;
  execute 'reset role';
  select invite_code into code from public.clubs where id = tests.id('okclosed');
  perform tests.act_as(tests.id('okcan'));
  perform public.join_club(code);
  perform public.join_open_club(tests.id('okopen'));
  execute 'reset role';
  perform tests.check(
    exists (select 1 from public.club_messages where club_id = tests.id('okclosed') and kind = 'joined' and user_id = tests.id('okcan')),
    'joining by code writes a joined line too');

  -- Now full (okaan, okbora, okcan): gone from the list, and nobody else gets in.
  perform tests.act_as(tests.id('okfatma'));
  perform tests.check(not exists (select 1 from public.open_clubs() where id = tests.id('okopen')), 'a full club is not listed');
  begin
    perform public.join_open_club(tests.id('okopen'));
    perform tests.check(false, 'a full open club takes nobody else');
  exception when raise_exception then
    perform tests.check(sqlerrm = 'The club is full', 'a full open club takes nobody else');
  end;
  execute 'reset role';

  -- okcan leaves; a left line follows and the seat is free again.
  perform tests.act_as(tests.id('okcan'));
  delete from public.club_members where club_id = tests.id('okopen') and user_id = tests.id('okcan');
  execute 'reset role';
  perform tests.check(
    exists (select 1 from public.club_messages where club_id = tests.id('okopen') and kind = 'left' and user_id = tests.id('okcan')),
    'leaving writes a left line');
  perform tests.act_as(tests.id('okfatma'));
  perform tests.check(exists (select 1 from public.open_clubs() where id = tests.id('okopen')), 'a freed seat lists it again');
  execute 'reset role';

  -- okdeniz, blocked by its owner, neither sees it nor gets in.
  perform tests.act_as(tests.id('okdeniz'));
  perform tests.check(not exists (select 1 from public.open_clubs() where id = tests.id('okopen')), 'a blocked reader does not see it');
  begin
    perform public.join_open_club(tests.id('okopen'));
    perform tests.check(false, 'a blocked reader cannot join it');
  exception when no_data_found then
    perform tests.check(true, 'a blocked reader cannot join it');
  end;
  execute 'reset role';

  -- Nobody writes or takes back such lines by hand.
  perform tests.act_as(tests.id('okbora'));
  begin
    insert into public.club_messages (club_id, user_id, kind, body) values (tests.id('okopen'), tests.id('okbora'), 'left', 'x');
    perform tests.check(false, 'a member cannot write a joined/left line');
  exception when insufficient_privilege then
    perform tests.check(true, 'a member cannot write a joined/left line');
  end;
  delete from public.club_messages where club_id = tests.id('okopen') and user_id = tests.id('okbora') and kind = 'joined';
  execute 'reset role';
  perform tests.check(
    exists (select 1 from public.club_messages where club_id = tests.id('okopen') and kind = 'joined' and user_id = tests.id('okbora')),
    'a member cannot take back their joined line');

  -- The owner turns it invite-only; it leaves the list.
  perform tests.act_as(tests.id('okaan'));
  update public.clubs set is_public = false where id = tests.id('okopen');
  execute 'reset role';
  perform tests.act_as(tests.id('okfatma'));
  perform tests.check(not exists (select 1 from public.open_clubs()), 'an owner can close it to the list');
  execute 'reset role';

  -- Closing the club and deleting an account still work, and write nothing.
  delete from auth.users where id = tests.id('okbora');
  perform tests.check(
    not exists (select 1 from public.club_messages where user_id = tests.id('okbora')),
    'an account that goes leaves no line behind');
  perform tests.act_as(tests.id('okaan'));
  delete from public.clubs where id = tests.id('okopen');
  execute 'reset role';
  perform tests.check(not exists (select 1 from public.clubs where id = tests.id('okopen')), 'the owner still closes the club');
end;
$$;
