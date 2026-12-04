-- Step 3 migration'ının (20261204010000_goals_and_challenges.sql) nesneleri
-- production'da dosyadakiyle birebir aynı mı?
-- YALNIZCA OKUR: tek bir SELECT, hiçbir satırı değiştirmez; kimlik, isim ya
-- da e-posta döndürmez. "beklenen" listesi, dosyanın geçici bir Postgres'e
-- uygulanmasından alınan parmak izleridir (md5).

with
expected(fp) as (values
    ('col:challenge_books:5cbf6822bf6f005c538bb4e2f2ecb0fa'),
    ('col:challenge_members:2fde7474500cc98c39f9c23bbebcc195'),
    ('col:challenges:786f1fcb251645588ca3e8a302ad7875'),
    ('con:challenge_books:challenge_books_book_id_fkey:ca8cef1c927466c06e7fe8222624d32f'),
    ('con:challenge_books:challenge_books_challenge_id_user_id_fkey:60b4b91725ec3f42833b1b4d4c065d46'),
    ('con:challenge_books:challenge_books_pkey:763cbd5bbebb7f95febd105a01f61051'),
    ('con:challenge_members:challenge_members_challenge_id_fkey:ca27da6807abc9913ad0e9bc2b5c8bdf'),
    ('con:challenge_members:challenge_members_pkey:c09d5895cfc0fa2345ebba66876c1f55'),
    ('con:challenge_members:challenge_members_user_id_fkey:85d8b2f5f0c0f6b4dcb854efb61a8cb1'),
    ('con:challenges:challenges_check1:be04749c9f4a9cacdee0bc14e1befcf5'),
    ('con:challenges:challenges_check:4e54e922661118e2f6aa11d19cd5731e'),
    ('con:challenges:challenges_invite_code_key:ae8e2f700eef147327f4a1b1e380b685'),
    ('con:challenges:challenges_kind_check:256172049ce19637a6ba6c1159c15317'),
    ('con:challenges:challenges_owner_fkey:b735bcbc0ca5b0c6d6f451011aec3b42'),
    ('con:challenges:challenges_pkey:4c6419b3704337bbfe50f018842a9ad3'),
    ('con:challenges:challenges_target_check:60f35d38a31592ade39ccdd54108f621'),
    ('con:challenges:challenges_title_check:f141e532d33a7f8b8e9d92ea0eb5da96'),
    ('con:profiles:profiles_monthly_goal_check:aca34928531c5530d50bfd594859f30d'),
    ('fn:private.is_challenge_member:2cf9fd5373113095efb38131c7b6e25c'),
    ('fn:public.challenge_preview:5b1627f2b9dff631cad5e25c1f13806a'),
    ('fn:public.challenge_progress:55e5e58e94f3fc6818bc988337e7c762'),
    ('fn:public.create_challenge:dcef1c0b34fbfc76298db1b6e31c2789'),
    ('fn:public.join_challenge:0b1c23e1da450bba3b6e9e0f6eb5d917'),
    ('idx:challenge_books_pkey'),
    ('idx:challenge_members_pkey'),
    ('idx:challenge_members_user'),
    ('idx:challenges_invite_code_key'),
    ('idx:challenges_pkey'),
    ('pol:challenge_books:Members pick books for a picked challenge:7fa544c3434dc61494ba741e8bde23b7'),
    ('pol:challenge_books:Members see the books they picked:18e1baee439b382fc5676cbb8b2e1868'),
    ('pol:challenge_books:Members unpick their books:bf75af110eaae18d268c878bfb13bf70'),
    ('pol:challenge_members:Members leave:e523376f9e8aa6bdfa7d4358628ac8f0'),
    ('pol:challenge_members:Members see who else is in:9e387a3325f82e954260fddb8d441fe8'),
    ('pol:challenges:Members see their challenges:2f7ed43a20480ccc7501d2e1938195e8'),
    ('pol:challenges:The owner ends the challenge:ba47ebbb9794d97e575a94a8e78396e6'),
    ('rls:challenge_books:true'),
    ('rls:challenge_members:true'),
    ('rls:challenges:true')
),
actual(fp) as (
select 'fn:' || n.nspname || '.' || p.proname || ':' || md5(p.prosrc || coalesce(array_to_string(p.proconfig, ','), '') || p.prosecdef::text || p.provolatile::text)
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where (n.nspname = 'public' and p.proname in ('create_challenge','challenge_preview','join_challenge','challenge_progress'))
   or (n.nspname = 'private' and p.proname = 'is_challenge_member')
union all
select 'con:' || c.conrelid::regclass || ':' || c.conname || ':' || md5(pg_get_constraintdef(c.oid))
from pg_constraint c
where c.conrelid in ('public.challenges'::regclass, 'public.challenge_members'::regclass, 'public.challenge_books'::regclass)
   or (c.conrelid = 'public.profiles'::regclass and c.conname = 'profiles_monthly_goal_check')
union all
select 'pol:' || tablename || ':' || policyname || ':' || md5(cmd || coalesce(qual, '') || coalesce(with_check, '') || array_to_string(roles, ','))
from pg_policies where tablename in ('challenges', 'challenge_members', 'challenge_books')
union all
select 'rls:' || relname || ':' || relrowsecurity from pg_class where oid in ('public.challenges'::regclass, 'public.challenge_members'::regclass, 'public.challenge_books'::regclass)
union all
select 'col:' || table_name || ':' || md5(string_agg(column_name || ' ' || data_type || ' ' || is_nullable || ' ' || coalesce(column_default, ''), ',' order by ordinal_position))
from information_schema.columns where table_schema = 'public' and table_name in ('challenges', 'challenge_members', 'challenge_books') group by table_name
union all
select 'idx:' || indexrelid::regclass from pg_index where indrelid in ('public.challenges'::regclass, 'public.challenge_members'::regclass, 'public.challenge_books'::regclass)
),
fn_acl as (
  select p.proname,
         has_function_privilege('anon', p.oid, 'execute') as anon,
         exists (select 1 from aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
                 where a.grantee = 0 and a.privilege_type = 'EXECUTE') as public,
         has_function_privilege('authenticated', p.oid, 'execute') as authenticated
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where (n.nspname = 'public' and p.proname in ('create_challenge', 'challenge_preview', 'join_challenge', 'challenge_progress'))
     or (n.nspname = 'private' and p.proname = 'is_challenge_member')
)
select jsonb_pretty(jsonb_build_object(
  '0_ne_zaman', now(),
  '1_eslesen', (select count(*) from expected e join actual a using (fp)),
  '1_beklenen_toplam', (select count(*) from expected),
  '2_eksik_ya_da_farkli (beklenen ama yok)', (select coalesce(jsonb_agg(split_part(fp, ':', 1) || ':' || split_part(fp, ':', 2) || ':' || split_part(fp, ':', 3) order by fp), '[]'::jsonb)
                                     from expected where fp not in (select fp from actual)),
  '3_fazla_ya_da_farkli (var ama beklenmiyor)', (select coalesce(jsonb_agg(split_part(fp, ':', 1) || ':' || split_part(fp, ':', 2) || ':' || split_part(fp, ':', 3) order by fp), '[]'::jsonb)
                                     from actual where fp not in (select fp from expected)),
  '4_fonksiyon_yetkileri (anon ve public false, authenticated true)', (select jsonb_agg(jsonb_build_object('ad', proname, 'anon', anon, 'public', public, 'authenticated', authenticated) order by proname) from fn_acl),
  '5_satirlar', jsonb_build_object(
    'challenges', (select count(*) from public.challenges),
    'challenge_members', (select count(*) from public.challenge_members),
    'challenge_books', (select count(*) from public.challenge_books)),
  '6_migration_kaydi_var_mi', exists (select 1 from supabase_migrations.schema_migrations where version = '20261204010000')
)) as step3_karsilastirma;
