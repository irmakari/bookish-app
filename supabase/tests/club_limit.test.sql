-- Kulüp limiti: en fazla 2 kulüp kurma, kurmadığı en fazla 5 kulübe katılma.
-- Runs once docs/taslak/kulup_limiti.sql is applied.
--
-- kl_ayse founds clubs and joins others; kl_o1..kl_o7 found the clubs she joins.

do $$
begin
  if to_regprocedure('private.check_club_room(uuid, boolean)') is null then
    raise notice 'skip  kulüp limiti is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h)
  from unnest(array['kl_ayse', 'kl_o1', 'kl_o2', 'kl_o3', 'kl_o4', 'kl_o5', 'kl_o6', 'kl_o7']) h;
  insert into public.books (id, title, pages) values ('kl1', 'Kulüp Kitabı', 200) on conflict do nothing;
end;
$$;

-- Founding
begin;
do $$
declare ok boolean; first uuid;
begin
  if not exists (select 1 from tests.ids where handle = 'kl_ayse') then return; end if;
  perform tests.act_as(tests.id('kl_ayse'));
  first := public.create_club('Bir', '', '#2F4A3A', 'kl1', null);
  perform public.create_club('İki', '', '#2F4A3A', 'kl1', null, 10, true);
  perform tests.check(true, 'ayse founds two clubs');
  begin
    perform public.create_club('Üç', '', '#2F4A3A', 'kl1', null); ok := false;
  exception when raise_exception then ok := sqlerrm = 'Too many clubs founded'; end;
  perform tests.check(ok, 'a third is refused');
  perform tests.check((select count(*) from public.clubs where owner = tests.id('kl_ayse')) = 2, 'and nothing of it is left behind');

  delete from public.clubs where id = first;
  perform public.create_club('Üç', '', '#2F4A3A', 'kl1', null);
  perform tests.check(true, 'deleting one makes room for another');
end $$;
rollback;

-- Joining
begin;
do $$
declare ok boolean; codes text[]; opened uuid; mine uuid;
begin
  if not exists (select 1 from tests.ids where handle = 'kl_ayse') then return; end if;
  for n in 1..6 loop
    perform tests.act_as(tests.id('kl_o' || n));
    perform public.create_club('Kulüp ' || n, '', '#2F4A3A', 'kl1', null);
  end loop;
  perform tests.act_as(tests.id('kl_o7'));
  opened := public.create_club('Açık', '', '#2F4A3A', 'kl1', null, 30, true);
  execute 'reset role';
  select array_agg(c.invite_code order by c.name) into codes
  from public.clubs c join tests.ids i on i.id = c.owner where i.handle like 'kl_o%' and not c.is_public;

  perform tests.act_as(tests.id('kl_ayse'));
  mine := public.create_club('Kendi', '', '#2F4A3A', 'kl1', null);
  for n in 1..5 loop perform public.join_club(codes[n]); end loop;
  perform tests.check(true, 'ayse joins five clubs, besides her own');

  begin
    perform public.join_club(codes[6]); ok := false;
  exception when raise_exception then ok := sqlerrm = 'Too many clubs joined'; end;
  perform tests.check(ok, 'a sixth by code is refused');
  begin
    perform public.join_open_club(opened); ok := false;
  exception when raise_exception then ok := sqlerrm = 'Too many clubs joined'; end;
  perform tests.check(ok, 'and a sixth open one too');

  perform tests.check(public.join_club(codes[1]) is not null, 'a club she is already in still opens with its code');
  perform public.create_club('Kendi 2', '', '#2F4A3A', 'kl1', null);
  perform tests.check(true, 'founding does not count toward joining, nor joining toward founding');

  delete from public.club_members where user_id = tests.id('kl_ayse')
    and club_id = (select id from public.clubs where invite_code = codes[1]);
  perform public.join_open_club(opened);
  perform tests.check(true, 'leaving one makes room for another');
end $$;
rollback;

-- Hitting the limit is counted
begin;
do $$
begin
  if not exists (select 1 from tests.ids where handle = 'kl_ayse') then return; end if;
  perform tests.act_as(tests.id('kl_ayse'));
  perform public.track('club_limit', '{"per": "found"}');
  execute 'reset role';
  perform tests.check((select count(*) from public.events where user_id = tests.id('kl_ayse') and name = 'club_limit') = 1,
    'a club limit event is kept');
end $$;
rollback;
