-- Deleting an account whose cover another reader still uses.
--
-- sibel adds a book by hand and photographs its cover; okan puts the same
-- book on his shelf. When sibel deletes her account, functions/delete-account
-- keeps that cover (okan still has the book) and removes her other files,
-- then deletes her from auth.users. The database part of that is here: the
-- storage constraints are those of production (read 2026-12-16), where
-- owner has no foreign key to auth.users and covers is a public bucket.

do $$
begin
  insert into tests.ids select h, tests.reader(h) from unnest(array['hs.sibel', 'hs.okan']) h;
  insert into storage.buckets (id, name, public) values ('covers', 'covers', true) on conflict (id) do nothing;
  insert into public.books (id, title, pages, created_by, cover_path)
  values ('hs-elle-eklenen', 'Elle eklenen kitap', 120, tests.id('hs.sibel'), tests.id('hs.sibel') || '/kept.jpg');
  insert into storage.objects (bucket_id, name, owner, owner_id)
  values ('covers', tests.id('hs.sibel') || '/kept.jpg', tests.id('hs.sibel'), tests.id('hs.sibel')::text);
  insert into public.user_books (user_id, book_id, status, page) values
    (tests.id('hs.sibel'), 'hs-elle-eklenen', 'reading', 10),
    (tests.id('hs.okan'), 'hs-elle-eklenen', 'reading', 30);
end;
$$;

begin;
do $$
declare
  sibel uuid := tests.id('hs.sibel');
  okan uuid := tests.id('hs.okan');
  cover text := tests.id('hs.sibel') || '/kept.jpg';
begin
  -- What the function does last, once the cover has been kept.
  delete from auth.users where id = sibel;

  perform tests.check(not exists (select 1 from auth.users where id = sibel), 'delete: the account is gone');
  perform tests.check(not exists (select 1 from public.user_books where user_id = sibel), 'delete: her shelf went with it');
  perform tests.check(
    (select created_by is null and cover_path = cover from public.books where id = 'hs-elle-eklenen'),
    'delete: the book stays in the catalogue, with its cover, added by no one');
  perform tests.check(
    exists (select 1 from storage.objects where bucket_id = 'covers' and name = cover),
    'delete: the cover file stays');

  perform tests.act_as(okan);
  perform tests.check(
    exists (select 1 from public.user_books where user_id = okan and book_id = 'hs-elle-eklenen'),
    'okan: the book is still on his shelf');
  perform tests.check(
    (select cover_path from public.books where id = 'hs-elle-eklenen') = cover,
    'okan: he still sees the book and where its cover is');
  execute 'reset role';
  perform tests.check(
    (select public from storage.buckets where id = 'covers'),
    'okan: the cover is read from a public bucket, whoever owned it');
end $$;
rollback;
