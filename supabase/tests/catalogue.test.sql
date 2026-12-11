-- W3: once the second step is applied, books from a search are written only
-- by the server (the service role), never by a reader.
do $$
begin
  if not exists (select 1 from pg_policies where policyname = 'Readers add books that are not from a search') then
    raise notice 'skip  catalogue first write is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['katalog.leyla']) h;
end;
$$;

begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'katalog.leyla') then return; end if;
  perform tests.act_as(tests.id('katalog.leyla'));
  begin
    insert into public.books (id, title, pages, created_by) values ('isbn-9789750719387', 'Yanlış Başlık', 100, tests.id('katalog.leyla')); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'a reader cannot add a book from a search');
  insert into public.books (id, title, pages, created_by)
  values ('3f2b8c1e-1d2a-4c3b-9a8f-0123456789ab', 'Elle eklenen', 120, tests.id('katalog.leyla'));
  perform tests.check(true, 'a reader still adds a book by hand');
  insert into public.books (id, title, pages, created_by) values ('yerli-katalog-kitabi', 'Uygulamanın kitabı', 200, tests.id('katalog.leyla'));
  perform tests.check(true, 'a reader still adds a book from the app''s own catalogue');
  execute 'set local role service_role';
  insert into public.books (id, title, pages, created_by) values ('isbn-9789750719387', 'Doğru Başlık', 300, tests.id('katalog.leyla'));
  perform tests.check((select title from public.books where id = 'isbn-9789750719387') = 'Doğru Başlık', 'the server (service role) adds it');
end $$;
rollback;
