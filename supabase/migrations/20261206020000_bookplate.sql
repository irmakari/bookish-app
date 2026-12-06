-- Step 6: Ex libris. Okurun etiket tasarımı profilde tutulur.
-- TASLAK: push'tan hemen önce supabase/migrations/20261206020000_bookplate.sql olarak
-- taşınır. Push'u kullanıcı çalıştırır. Yalnızca ekleme: mevcut veriye dokunmaz.
--
-- {"style": "classic" | "framed" | "stamp" | "label",
--  "name": "name" | "handle",
--  "ornament": "none" | "flower" | "star" | "leaf" | "moon" | "cat"}
-- Boşsa (null) uygulama varsayılanı çizer. Okuma ve yazma, profilin var olan
-- politikalarıyla olur: herkes görür (adı gibi), yalnızca sahibi değiştirir.

alter table public.profiles add column if not exists bookplate jsonb;

alter table public.profiles drop constraint if exists profiles_bookplate_shape;
alter table public.profiles add constraint profiles_bookplate_shape check (
  bookplate is null or (
    jsonb_typeof(bookplate) = 'object'
    and pg_column_size(bookplate) <= 256
    and coalesce(bookplate ->> 'style', 'classic') in ('classic', 'framed', 'stamp', 'label')
    and coalesce(bookplate ->> 'name', 'name') in ('name', 'handle')
    and coalesce(bookplate ->> 'ornament', 'none') in ('none', 'flower', 'star', 'leaf', 'moon', 'cat')
  )
);
