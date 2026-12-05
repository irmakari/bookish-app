-- Step 5 migration'ının (20261205010000_reading_lists.sql) nesneleri production'da
-- dosyadakiyle birebir aynı mı, ve migration geçmişine kim, kaç kez yazmaya çalıştı?
-- YALNIZCA OKUR: tek bir SELECT, hiçbir satırı değiştirmez; kimlik, isim ya da
-- e-posta döndürmez. "beklenen" listesi, dosyanın geçici bir Postgres'e
-- uygulanmasından alınan parmak izleridir (md5).

with
expected(fp) as (values
    ('col:list_items:4fecbbc94bd9806cf262780af5f5277c'),
    ('col:lists:4840e957b9e9464e868f40c3531f8227'),
    ('con:list_items:list_items_book_id_fkey:ca8cef1c927466c06e7fe8222624d32f'),
    ('con:list_items:list_items_list_id_fkey:82f0a7f915a8e2e7710494aed7050804'),
    ('con:list_items:list_items_note_check:5f8ff9c0f25bd9f5a1e01babe7474014'),
    ('con:list_items:list_items_pkey:5897abe3178f413b8b31313541436e90'),
    ('con:lists:lists_about_check:9f01e0315fcd9fe3fe7bec1a05172072'),
    ('con:lists:lists_color_check:e36e95bef77bdad6ce30694e96744bc5'),
    ('con:lists:lists_owner_fkey:b735bcbc0ca5b0c6d6f451011aec3b42'),
    ('con:lists:lists_pkey:4c6419b3704337bbfe50f018842a9ad3'),
    ('con:lists:lists_title_check:f141e532d33a7f8b8e9d92ea0eb5da96'),
    ('con:lists:lists_visibility_check:87da879035a33f5f22401306c4e2caa1'),
    ('fn:private.can_see_list:25f3472a7f7a10323b9b27370fd709e9'),
    ('fn:private.list_limits:1ad8679ec9f3ba5034ee677d9e68c60a'),
    ('fn:private.owns_list:47a3426ddc06ae73034676b0306c6af6'),
    ('fn:private.touch_list:0db24659c64c56759fa007f099a5fd53'),
    ('idx:list_items_pkey'),
    ('idx:lists_owner'),
    ('idx:lists_pkey'),
    ('pol:list_items:List books as the list allows:e6d7e386a615faa71e68f228a0bda85f'),
    ('pol:list_items:Owners add books to their lists:3c8fba1abb084ae58a20595d70cfb8e5'),
    ('pol:list_items:Owners change books on their lists:48ee886a8b0250f7133315c011f337bd'),
    ('pol:list_items:Owners take books off their lists:3139f708eb46a081435233eae6998509'),
    ('pol:lists:Lists as their owner allows:008f2273e33d9a23d59c9e73a4be6db9'),
    ('pol:lists:Owners change their lists:fc1559a84958da389617fb00c4fdf9a5'),
    ('pol:lists:Owners delete their lists:ba47ebbb9794d97e575a94a8e78396e6'),
    ('pol:lists:Readers make their own lists:eee4c9e474e76f54a1d07598805467b5'),
    ('rls:list_items:true'),
    ('rls:lists:true'),
    ('trg:list_items:list_items_limit:180262d7a34465d92a5a05c9158c1f88'),
    ('trg:lists:lists_limit:550bc4bf526a521a6467c61733a14912'),
    ('trg:lists:lists_touch:f26b45cf6ae63c4a0857efeb96e1a13e')
),
actual(fp) as (
select 'fn:' || n.nspname || '.' || p.proname || ':' || md5(p.prosrc || coalesce(array_to_string(p.proconfig, ','), '') || p.prosecdef::text || p.provolatile::text)
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'private' and p.proname in ('can_see_list', 'owns_list', 'list_limits', 'touch_list')
union all
select 'con:' || c.conrelid::regclass || ':' || c.conname || ':' || md5(pg_get_constraintdef(c.oid))
from pg_constraint c
where c.conrelid in ('public.lists'::regclass, 'public.list_items'::regclass)
union all
select 'pol:' || tablename || ':' || policyname || ':' || md5(cmd || coalesce(qual, '') || coalesce(with_check, '') || array_to_string(roles, ','))
from pg_policies where tablename in ('lists', 'list_items')
union all
select 'rls:' || relname || ':' || relrowsecurity from pg_class where oid in ('public.lists'::regclass, 'public.list_items'::regclass)
union all
select 'col:' || table_name || ':' || md5(string_agg(column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, ''), ',' order by ordinal_position))
from information_schema.columns where table_schema = 'public' and table_name in ('lists', 'list_items') group by table_name
union all
select 'idx:' || indexrelid::regclass from pg_index where indrelid in ('public.lists'::regclass, 'public.list_items'::regclass)
union all
select 'trg:' || tgrelid::regclass || ':' || tgname || ':' || md5(pg_get_triggerdef(oid)) from pg_trigger
where tgrelid in ('public.lists'::regclass, 'public.list_items'::regclass) and not tgisinternal
)
select jsonb_pretty(jsonb_build_object(
  '0_ne_zaman', now(),
  '1_eslesen', (select count(*) from expected e join actual a using (fp)),
  '1_beklenen_toplam', (select count(*) from expected),
  '2_eksik_ya_da_farkli', (select coalesce(jsonb_agg(split_part(fp, ':', 1) || ':' || split_part(fp, ':', 2) || ':' || split_part(fp, ':', 3) order by fp), '[]'::jsonb)
                           from expected where fp not in (select fp from actual)),
  '3_fazla_ya_da_farkli', (select coalesce(jsonb_agg(split_part(fp, ':', 1) || ':' || split_part(fp, ':', 2) || ':' || split_part(fp, ':', 3) order by fp), '[]'::jsonb)
                           from actual where fp not in (select fp from expected)),
  '4_fonksiyon_yetkileri (anon false)', (
    select jsonb_agg(jsonb_build_object('ad', p.proname, 'anon', has_function_privilege('anon', p.oid, 'execute'),
                                        'authenticated', has_function_privilege('authenticated', p.oid, 'execute')) order by p.proname)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname in ('can_see_list', 'owns_list')),
  '5_satirlar', jsonb_build_object('lists', (select count(*) from public.lists), 'list_items', (select count(*) from public.list_items)),
  '6_migration_kaydi_var_mi', exists (select 1 from supabase_migrations.schema_migrations where version = '20261205010000'),
  -- Migration geçmişine yazan ya da onu okuyan komutlar: hangi rol, kaç kez.
  '7_gecmis_tablosuna_dokunan_komutlar', (
    select coalesce(jsonb_agg(jsonb_build_object('rol', r.rolname, 'kac_kez', s.calls,
             'komut', left(regexp_replace(s.query, '\s+', ' ', 'g'), 120)) order by s.calls desc), '[]'::jsonb)
    from pg_stat_statements s join pg_roles r on r.oid = s.userid
    where s.query ilike '%supabase_migrations.schema_migrations%'),
  -- Step 5'in ilk komutu: hangi rol, kaç kez başarıyla çalıştırdı.
  '8_create_table_lists', (
    select coalesce(jsonb_agg(jsonb_build_object('rol', r.rolname, 'kac_kez', s.calls)), '[]'::jsonb)
    from pg_stat_statements s join pg_roles r on r.oid = s.userid
    where s.query ilike '%create table public.lists%')
)) as step5_karsilastirma;
