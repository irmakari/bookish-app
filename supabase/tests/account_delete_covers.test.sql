-- Deleting an account whose cover stays for another reader
-- (docs/taslak/hesap_silme_kapaklari.sql, used by functions/delete-account).
--
-- sibel added a book by hand with her own cover; okan has it on his shelf,
-- so the cover stays when sibel leaves. Supabase does not delete an account
-- that still owns files; here that is the foreign key added below.

do $$
begin
  if to_regprocedure('public.release_kept_covers(uuid, text[])') is null then
    raise notice 'skip  releasing kept covers is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['hs.sibel', 'hs.okan']) h;
  insert into storage.buckets (id, name, public) values ('covers', 'covers', true) on conflict (id) do nothing;
  insert into storage.objects (bucket_id, name, owner, owner_id) values
    ('covers', tests.id('hs.sibel') || '/kept.jpg', tests.id('hs.sibel'), tests.id('hs.sibel')::text),
    ('covers', tests.id('hs.okan') || '/his.jpg', tests.id('hs.okan'), tests.id('hs.okan')::text),
    ('avatars', tests.id('hs.sibel') || '/kept.jpg', tests.id('hs.sibel'), tests.id('hs.sibel')::text);
end;
$$;

-- Readers cannot call it, not even for themselves
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'hs.sibel') then return; end if;
  perform tests.act_as(tests.id('hs.sibel'));
  begin
    perform public.release_kept_covers(tests.id('hs.sibel'), array[tests.id('hs.sibel') || '/kept.jpg']);
    perform tests.check(false, 'reader: cannot let go of covers');
  exception when insufficient_privilege then
    perform tests.check(true, 'reader: cannot let go of covers');
  end;
end $$;
rollback;

-- The service role lets go of the reader's own kept covers, and only those
begin;
do $$
declare
  released integer;
begin
  if not exists (select 1 from tests.ids where handle = 'hs.sibel') then return; end if;
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  execute 'set local role service_role';
  released := public.release_kept_covers(tests.id('hs.sibel'), array[
    tests.id('hs.sibel') || '/kept.jpg',
    -- Not in her folder, and not a cover: both left alone.
    tests.id('hs.okan') || '/his.jpg',
    tests.id('hs.sibel') || '/kept.jpg-not-there'
  ]);
  execute 'reset role';
  perform tests.check(released = 1, 'service: one cover let go of');
  perform tests.check(
    (select owner is null and owner_id is null from storage.objects where bucket_id = 'covers' and name = tests.id('hs.sibel') || '/kept.jpg'),
    'service: the kept cover has no owner');
  perform tests.check(
    (select count(*) from storage.objects where name = tests.id('hs.sibel') || '/kept.jpg') = 2,
    'service: the file itself stays');
  perform tests.check(
    (select owner from storage.objects where bucket_id = 'covers' and name = tests.id('hs.okan') || '/his.jpg') = tests.id('hs.okan'),
    'service: another reader''s cover keeps its owner');
  perform tests.check(
    (select owner from storage.objects where bucket_id = 'avatars' and name = tests.id('hs.sibel') || '/kept.jpg') = tests.id('hs.sibel'),
    'service: files outside covers keep their owner');
end $$;
rollback;

-- With storage's foreign key, the account goes only once the cover is let go of
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'hs.sibel') then return; end if;
  delete from storage.objects where bucket_id = 'avatars';
  alter table storage.objects add constraint objects_owner_fkey_test foreign key (owner) references auth.users (id);
  begin
    delete from auth.users where id = tests.id('hs.sibel');
    perform tests.check(false, 'delete: an owner of a file cannot be deleted');
  exception when foreign_key_violation then
    perform tests.check(true, 'delete: an owner of a file cannot be deleted');
  end;
  perform public.release_kept_covers(tests.id('hs.sibel'), array[tests.id('hs.sibel') || '/kept.jpg']);
  delete from auth.users where id = tests.id('hs.sibel');
  perform tests.check(not exists (select 1 from auth.users where id = tests.id('hs.sibel')), 'delete: the account goes after its covers are let go of');
  perform tests.check(exists (select 1 from storage.objects where name = tests.id('hs.sibel') || '/kept.jpg'), 'delete: the kept cover is still there');
end $$;
rollback;
