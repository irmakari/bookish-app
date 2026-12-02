-- A reader's own photo of their copy's cover, kept on their shelf entry so
-- the shared book (and everyone else's view of it) stays as it is. The spine
-- colour taken from that photo goes with it.
alter table public.user_books add column if not exists cover_path text;
alter table public.user_books add column if not exists cover_spine text
  check (cover_spine is null or cover_spine ~ '^#[0-9a-fA-F]{6}$');
