-- Books found through Google Books or Open Library keep the address of
-- their cover there, instead of a file of our own.
alter table public.books add column if not exists cover_url text
  check (cover_url is null or cover_url ~ '^https://');
