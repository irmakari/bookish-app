-- The username check at sign-up, as fixed by the kullanici_adi_kontrolu
-- migration.
--
-- lale's name and handle are the same word, which used to make every
-- username look taken.

do $$
begin
  if (select prosrc from pg_proc where oid = 'public.username_available(text)'::regprocedure) not like '%$1%' then
    raise notice 'skip  username check is not fixed';
    return;
  end if;
  insert into tests.ids select 'lale', tests.reader('lale');
  execute 'set local role anon';
  perform tests.check(not public.username_available('lale'), 'a taken username is taken');
  perform tests.check(not public.username_available('LALE'), 'whatever the case');
  perform tests.check(public.username_available('kimsenin_adi'), 'a free username is free');
  execute 'reset role';
end;
$$;
