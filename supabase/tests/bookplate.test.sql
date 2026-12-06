-- Ex libris: a reader saves their design, friends read it, nobody else changes it.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'bookplate') then
    raise notice 'skip  ex libris is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['jale', 'kaan']) h;
end;
$$;

begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'jale') then return; end if;
  perform tests.act_as(tests.id('jale'));
  update public.profiles set bookplate = '{"style":"stamp","name":"handle","ornament":"cat"}' where id = tests.id('jale');
  perform tests.check((select bookplate ->> 'style' from public.profiles where id = tests.id('jale')) = 'stamp', 'jale saves her design');
  begin
    update public.profiles set bookplate = '{"style":"neon"}' where id = tests.id('jale'); ok := false;
  exception when check_violation then ok := true; end;
  perform tests.check(ok, 'an unknown style is refused');
  begin
    update public.profiles set bookplate = to_jsonb(repeat('x', 400)) where id = tests.id('jale'); ok := false;
  exception when check_violation then ok := true; end;
  perform tests.check(ok, 'something that is not a design is refused');
  perform tests.act_as(tests.id('kaan'));
  perform tests.check((select bookplate ->> 'ornament' from public.profiles where id = tests.id('jale')) = 'cat', 'kaan reads jale''s design');
  update public.profiles set bookplate = '{"style":"label"}' where id = tests.id('jale');
  perform tests.check((select bookplate ->> 'style' from public.profiles where id = tests.id('jale')) = 'stamp', 'kaan cannot change it');
end $$;
rollback;
