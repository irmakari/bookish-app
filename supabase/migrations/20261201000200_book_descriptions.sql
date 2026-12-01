-- The back-cover text of a book found online, shown on its page.
alter table public.books add column if not exists description text
  check (description is null or char_length(description) <= 2000);
