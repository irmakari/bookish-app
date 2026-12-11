-- An admin takes away a photo others see: a reader's profile photo or a
-- hand-added book's cover (supabase/migrations/20261211010000_yonetici_foto_kaldirma.sql).
--
-- nazli is the admin; sibel has a profile photo and added a book with her own
-- cover; okan is an ordinary reader who tries the same.

do $$
begin
  if to_regprocedure('public.admin_remove_avatar(uuid)') is null then
    raise notice 'skip  admin photo removal is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['nazli', 'sibel', 'okan']) h;
  insert into public.admins (user_id) values (tests.id('nazli'));
  update public.profiles set avatar_path = tests.id('sibel') || '/avatar-1.jpg' where id = tests.id('sibel');
  insert into public.books (id, title, pages, cover_path, created_by) values
    ('7a1b2c3d-0000-4000-8000-00000000f001', 'Sibelin kitabı', 120,
     tests.id('sibel') || '/7a1b2c3d-0000-4000-8000-00000000f001.jpg', tests.id('sibel'));
  insert into storage.objects (bucket_id, name) values
    ('avatars', tests.id('sibel') || '/avatar-1.jpg'),
    ('covers', tests.id('sibel') || '/7a1b2c3d-0000-4000-8000-00000000f001.jpg'),
    ('journal', tests.id('sibel') || '/sayfa.jpg');
end;
$$;

-- An ordinary reader can do none of it
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'nazli') then return; end if;
  perform tests.act_as(tests.id('okan'));
  perform tests.check(public.admin_remove_avatar(tests.id('sibel')) is null, 'reader: avatar removal answers nothing');
  perform tests.check(public.admin_remove_book_cover('7a1b2c3d-0000-4000-8000-00000000f001') is null, 'reader: cover removal answers nothing');
  delete from storage.objects where name like tests.id('sibel') || '/%';
  execute 'reset role';
  perform tests.check((select avatar_path from public.profiles where id = tests.id('sibel')) is not null, 'reader: the avatar stays');
  perform tests.check((select cover_path from public.books where id = '7a1b2c3d-0000-4000-8000-00000000f001') is not null, 'reader: the cover stays');
  perform tests.check((select count(*) from storage.objects where name like tests.id('sibel') || '/%') = 3, 'reader: no file of another reader deleted');
end $$;
rollback;

-- The admin sees the photos in the lists
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'nazli') then return; end if;
  -- Kept inside this transaction, so other files' report counts stay as they are.
  insert into public.reports (reporter, kind, target_id, reason) values
    (tests.id('okan'), 'profile', tests.id('sibel'), 'inappropriate');
  perform tests.act_as(tests.id('nazli'));
  perform tests.check(
    (select reported_avatar_path from public.admin_reports() where target_id = tests.id('sibel')) = tests.id('sibel') || '/avatar-1.jpg',
    'admin: a profile report carries the photo');
  perform tests.check(
    (select cover_path from public.admin_books(true) where id = '7a1b2c3d-0000-4000-8000-00000000f001') is not null,
    'admin: a hand-added book carries its cover');
end $$;
rollback;

-- The admin takes them away
begin;
do $$
declare path text;
begin
  if not exists (select 1 from tests.ids where handle = 'nazli') then return; end if;
  perform tests.act_as(tests.id('nazli'));

  path := public.admin_remove_avatar(tests.id('sibel'));
  perform tests.check(path = tests.id('sibel') || '/avatar-1.jpg', 'admin: avatar removal hands back the file');
  perform tests.check(public.admin_remove_avatar(tests.id('sibel')) is null, 'admin: a second time there is nothing');
  perform tests.check(exists (select 1 from storage.objects where bucket_id = 'avatars' and name = path), 'admin: sees the avatar file');
  delete from storage.objects where bucket_id = 'avatars' and name = path;

  path := public.admin_remove_book_cover('7a1b2c3d-0000-4000-8000-00000000f001');
  perform tests.check(path like '%/7a1b2c3d-0000-4000-8000-00000000f001.jpg', 'admin: cover removal hands back the file');
  delete from storage.objects where bucket_id = 'covers' and name = path;

  -- Private photos stay out of reach.
  delete from storage.objects where bucket_id = 'journal';

  execute 'reset role';
  perform tests.check((select avatar_path from public.profiles where id = tests.id('sibel')) is null, 'admin: the avatar is gone');
  perform tests.check(exists (select 1 from public.profiles where id = tests.id('sibel')), 'admin: the account stays');
  perform tests.check(
    (select cover_path from public.books where id = '7a1b2c3d-0000-4000-8000-00000000f001') is null
      and exists (select 1 from public.books where id = '7a1b2c3d-0000-4000-8000-00000000f001'),
    'admin: the cover is gone, the book stays');
  perform tests.check(not exists (select 1 from storage.objects where bucket_id in ('avatars', 'covers') and name like tests.id('sibel') || '/%'),
    'admin: both files deleted');
  perform tests.check(exists (select 1 from storage.objects where bucket_id = 'journal' and name like tests.id('sibel') || '/%'),
    'admin: journal photos untouched');
end $$;
rollback;
