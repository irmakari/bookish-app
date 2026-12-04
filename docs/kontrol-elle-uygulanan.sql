-- Step 3 ve Step 4 migration'ları `db push`'tan önce production'da zaten
-- vardı. Bu sorgu, Step 4'ün sütununun dosyayla aynı olup olmadığını ve
-- migration SQL'lerini hangi rolün kaç kez çalıştırdığını gösterir.
-- YALNIZCA OKUR: tek bir SELECT, hiçbir satırı değiştirmez. Kimlik, isim ya
-- da e-posta döndürmez; yalnızca tanımlar, rol adları ve sayılar.

select jsonb_pretty(jsonb_build_object(
  '0_ne_zaman', now(),

  -- Step 4: sütun ve kuralı (beklenen: text, boş olabilir, altı kelimelik kural).
  '1_mood_sutunu', (
    select jsonb_build_object(
      'tur', format_type(a.atttypid, a.atttypmod),
      'bos_olabilir', not a.attnotnull,
      'varsayilan', pg_get_expr(d.adbin, d.adrelid))
    from pg_attribute a
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attrelid = 'public.reading_sessions'::regclass and a.attname = 'mood' and not a.attisdropped),
  '2_mood_kurali', (
    select coalesce(jsonb_agg(jsonb_build_object('ad', c.conname, 'tanim', pg_get_constraintdef(c.oid))), '[]'::jsonb)
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conrelid = 'public.reading_sessions'::regclass and a.attname = 'mood'),
  '3_mood_dolu_satir', (select count(*) from public.reading_sessions where mood is not null),
  '4_step4_kaydi_var_mi', exists (select 1 from supabase_migrations.schema_migrations where version = '20261205000000'),

  -- Kim çalıştırdı: migration'lardaki ayırt edici komutlar, rolüyle ve kaç kez.
  -- pg_stat_statements kapalıysa bu bölüm hata vermez, boş döner.
  '5_calistiran_roller', (
    select coalesce(jsonb_agg(jsonb_build_object(
             'rol', r.rolname,
             'kac_kez', s.calls,
             'komut', left(regexp_replace(s.query, '\s+', ' ', 'g'), 140))
           order by r.rolname), '[]'::jsonb)
    from pg_stat_statements s
    join pg_roles r on r.oid = s.userid
    where s.query ilike '%add column mood%'
       or s.query ilike '%add column monthly_goal%'
       or s.query ilike '%create table public.challenges%'
       or s.query ilike '%schema_migrations%20261204010000%'
       or s.query ilike '%schema_migrations%20261205000000%')
)) as elle_uygulanan;
