-- The colour of the ribbon a reader keeps in a book they are reading,
-- chosen on the book's page; none means the app picks one to suit the spine.
alter table public.user_books add column if not exists ribbon text
  check (ribbon is null or ribbon ~ '^#[0-9a-fA-F]{6}$');
