-- M1 (20261204000000_privacy_groundwork) production'a doğru uygulandı mı?
-- YALNIZCA OKUR: tek bir SELECT, hiçbir satırı değiştirmez, yan etkili
-- fonksiyon çağırmaz. Not metni, e-posta ya da kimlik döndürmez.
-- Her satırın yanında beklenen değer yazıyor: "tamam" true olmalı.

select jsonb_pretty(jsonb_build_object(
  '0_ne_zaman', now(),

  '1_migration_kaydi', (
    select jsonb_build_object(
      'son_uc', (select jsonb_agg(version order by version desc)
                 from (select version from supabase_migrations.schema_migrations
                       order by version desc limit 3) v),
      'tamam', exists (select 1 from supabase_migrations.schema_migrations
                       where version = '20261204000000'))),

  '2_private_semasi', (
    select jsonb_build_object(
      'var', to_regnamespace('private') is not null,
      'anon_kullanabilir (false)', coalesce(has_schema_privilege('anon', 'private', 'usage'), false),
      'authenticated_kullanabilir (true)', coalesce(has_schema_privilege('authenticated', 'private', 'usage'), false))),

  '3_fonksiyonlar', (
    select jsonb_agg(jsonb_build_object(
             'ad', n.nspname || '.' || p.proname,
             'definer', p.prosecdef,
             'search_path_bos', coalesce('search_path=""' = any(p.proconfig), false),
             'public_execute', exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                                       where a.grantee = 0 and a.privilege_type = 'EXECUTE'),
             'anon_execute', has_function_privilege('anon', p.oid, 'execute'),
             'authenticated_execute', has_function_privilege('authenticated', p.oid, 'execute'))
           order by n.nspname, p.proname)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private'
       or (n.nspname = 'public' and p.proname in ('club_progress', 'locked_note_markers', 'delete_account'))),

  '4_sutunlar', jsonb_build_object(
    'notlar (legacy|shared -> adet; beklenen: hepsi legacy, hiçbiri shared)', (
      select coalesce(jsonb_object_agg(k, c), '{}'::jsonb)
      from (select legacy::text || '|' || shared::text as k, count(*) as c
            from public.notes group by 1) x),
    'notes_varsayilanlar (shared=false, legacy=false)', (
      select jsonb_object_agg(column_name, column_default)
      from information_schema.columns
      where table_schema = 'public' and table_name = 'notes' and column_name in ('shared', 'legacy')),
    'profil_gorunurlugu (beklenen: hepsi friends)', (
      select coalesce(jsonb_object_agg(library_visibility, c), '{}'::jsonb)
      from (select library_visibility, count(*) as c from public.profiles group by 1) x),
    'profil_varsayilani (private)', (
      select column_default from information_schema.columns
      where table_schema = 'public' and table_name = 'profiles' and column_name = 'library_visibility')),

  '5_politikalar', (
    select jsonb_object_agg(tablename, politikalar)
    from (select tablename, jsonb_agg(cmd || ': ' || policyname order by cmd, policyname) as politikalar
          from pg_policies
          where schemaname = 'public'
            and tablename in ('quotes', 'journal_stickers', 'journal_photos', 'journal_placements',
                              'reading_sessions', 'books', 'notes', 'user_books', 'shelf_layouts', 'postits')
          group by tablename) x),

  '6_katalog_ve_postit', jsonb_build_object(
    'kapak_kurali_gecerli (true)', (select convalidated from pg_constraint
                                    where conname = 'books_cover_url_known_source'),
    'books_guard_tetikleyici (true)', exists (select 1 from pg_trigger
                                              where tgname = 'books_guard' and not tgisinternal),
    'postit_tekil_indeks (true)', to_regclass('public.postits_one_per_book') is not null,
    'postit_hiz_indeksi (true)', to_regclass('public.postits_from_recent') is not null,
    'postit_hiz_tetikleyici (true)', exists (select 1 from pg_trigger
                                             where tgname = 'postits_rate_limit' and not tgisinternal)),

  '7_bucketlar (covers 3 MB, avatars/journal 15 MB; jpeg/png/webp)', (
    select jsonb_agg(jsonb_build_object(
             'bucket', id,
             'boyut_siniri_mb', file_size_limit / 1024.0 / 1024.0,
             'mime', allowed_mime_types) order by id)
    from storage.buckets),

  '8_delete_account (authenticated_execute false)', (
    select jsonb_build_object(
      'acl', p.proacl::text,
      'authenticated_execute', has_function_privilege('authenticated', p.oid, 'execute'))
    from pg_proc p where p.oid = to_regprocedure('public.delete_account()'))
)) as m1_sonrasi;
