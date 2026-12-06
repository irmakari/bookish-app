-- M2 (20261206000000_privacy_visibility) doğru uygulandı mı?
-- YALNIZCA OKUR: tek bir SELECT, hiçbir satırı değiştirmez. Her satırda
-- "tamam" true olmalı.

select jsonb_pretty(jsonb_build_object(
  '0_ne_zaman', now(),

  '1_migration_kaydi', jsonb_build_object(
    'tamam', exists (select 1 from supabase_migrations.schema_migrations where version = '20261206000000')),

  '2_herkese_acik_okuma_kalmadi', jsonb_build_object(
    'tamam', not exists (select 1 from pg_policies
                         where schemaname = 'public' and tablename in ('notes', 'user_books', 'shelf_layouts')
                           and cmd = 'SELECT' and qual = 'true')),

  '3_yeni_politikalar', (
    select jsonb_build_object(
      'bulunan', jsonb_agg(tablename || ': ' || policyname order by tablename, policyname),
      'tamam', count(*) = 5)
    from pg_policies
    where schemaname = 'public'
      and policyname in ('Own notes, and friends'' shared notes up to the page reached',
                         'Shelf as its owner allows',
                         'Club members see each other''s current club book (transitional)',
                         'Shelf layout as its owner allows',
                         'Readers leave post-its on friends'' books')),

  '4_eski_postit_kurali_gitti', jsonb_build_object(
    'tamam', not exists (select 1 from pg_policies
                         where schemaname = 'public' and tablename = 'postits' and policyname = 'Readers leave post-its')),

  '5_tum_politikalar', (
    select jsonb_object_agg(tablename, politikalar)
    from (select tablename, jsonb_agg(policyname || ' [' || cmd || ']' order by policyname) as politikalar
          from pg_policies
          where schemaname = 'public' and tablename in ('notes', 'user_books', 'shelf_layouts', 'postits')
          group by tablename) p)
));
