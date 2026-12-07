-- Turkish letters for two catalogue titles that Google Books sent without
-- them (Rafım test, B12). A one-off data fix, not a migration: run it in the
-- SQL editor. From now on book-search keeps the spelling with Turkish
-- letters itself (once that function is deployed).
--
-- First look: each title should appear once, as the source sent it.
select id, title, author from public.books
where title in ('Hayvan Ciftligi', 'Gece Yarisi Kütüphanesi');

-- Then fix. Only the letters change; the words stay the same.
update public.books set title = 'Hayvan Çiftliği' where title = 'Hayvan Ciftligi';
update public.books set title = 'Gece Yarısı Kütüphanesi' where title = 'Gece Yarisi Kütüphanesi';
