-- Ajanda: a planner is its owner's alone until they share the intro page;
-- the feed post follows the switch. Runs once 20261207020000_ajanda.sql is applied.
--
-- nilufer owns the planner, oyku is another reader, ufuk blocks nilufer.

do $$
begin
  if to_regclass('public.planners') is null then
    raise notice 'skip  ajanda is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['nilufer', 'oyku', 'ufuk']) h;
  insert into public.blocks (blocker, blocked) values (tests.id('ufuk'), tests.id('nilufer'));
end;
$$;

begin;
do $$
declare ok boolean; planner uuid; d text;
begin
  if not exists (select 1 from tests.ids where handle = 'nilufer') then return; end if;
  d := tests.id('nilufer')::text;

  perform tests.act_as(tests.id('nilufer'));
  insert into public.planners (title, year, cover_path, spine)
  values ('2027 ajandam', 2027, d || '/cover-1.jpg', '#2E4A3B') returning id into planner;
  insert into storage.objects (bucket_id, name) values ('planners', d || '/cover-1.jpg'), ('planners', d || '/spread-1.jpg');
  perform tests.check((select count(*) from public.planners) = 1, 'nilufer adds a planner');

  begin
    update public.planners set shared = true where id = planner; ok := false;
  exception when check_violation then ok := true; end;
  perform tests.check(ok, 'no sharing before there is an intro page');

  begin
    insert into public.planners (title, cover_path) values ('başkasının', tests.id('oyku')::text || '/x.jpg'); ok := false;
  exception when check_violation then ok := true; end;
  perform tests.check(ok, 'a photo outside her own folder is refused');

  begin
    insert into public.posts (user_id, kind, planner_id) values (tests.id('nilufer'), 'planner', planner); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'a planner post cannot be written by hand');

  update public.planners set spread_path = d || '/spread-1.jpg' where id = planner;

  perform tests.act_as(tests.id('oyku'));
  perform tests.check((select count(*) from public.planners) = 0, 'oyku does not see a planner that is not shared');
  perform tests.check((select count(*) from storage.objects where bucket_id = 'planners') = 0, 'nor its photos');
  update public.planners set title = 'oyku' where id = planner;

  perform tests.act_as(tests.id('nilufer'));
  perform tests.check((select title from public.planners where id = planner) = '2027 ajandam', 'oyku cannot change it');
  update public.planners set shared = true where id = planner;
  perform tests.check((select count(*) from public.posts where planner_id = planner and kind = 'planner') = 1, 'sharing puts it in the feed');
  update public.planners set title = '2027' where id = planner;
  perform tests.check((select count(*) from public.posts where planner_id = planner) = 1, 'once');

  perform tests.act_as(tests.id('oyku'));
  perform tests.check((select count(*) from public.planners) = 1, 'oyku sees the shared planner');
  perform tests.check((select count(*) from storage.objects where bucket_id = 'planners') = 2, 'and its photos');
  perform tests.check((select count(*) from public.posts where planner_id = planner) = 1, 'and its post');

  perform tests.act_as(tests.id('ufuk'));
  perform tests.check((select count(*) from public.planners) = 0, 'ufuk, who blocked nilufer, does not');
  perform tests.check((select count(*) from storage.objects where bucket_id = 'planners') = 0, 'nor the photos');

  perform tests.act_as(tests.id('nilufer'));
  update public.planners set shared = false where id = planner;
  perform tests.check((select count(*) from public.posts where planner_id = planner) = 0, 'unsharing takes the post away');

  update public.planners set shared = true where id = planner;
  delete from public.posts where planner_id = planner;
  perform tests.check(not (select shared from public.planners where id = planner), 'deleting the post unshares the planner');

  update public.planners set shared = true where id = planner;
  delete from public.planners where id = planner;
  perform tests.check((select count(*) from public.posts where kind = 'planner') = 0, 'deleting the planner deletes its post');
end $$;
rollback;
