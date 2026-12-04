-- Step 3 migration'ı "monthly_goal zaten var" diye durdu. Production'da ne
-- olduğunu görmek için.
-- YALNIZCA OKUR: tek bir SELECT, hiçbir satırı değiştirmez. Kimlik, isim ya
-- da e-posta döndürmez; yalnızca tanımlar ve sayılar.

select jsonb_pretty(jsonb_build_object(
  '0_ne_zaman', now(),

  -- Sütunun tanımı: tür, boş olabilir mi, varsayılan, açıklama.
  '1_monthly_goal_sutunu', (
    select jsonb_build_object(
      'tur', format_type(a.atttypid, a.atttypmod),
      'bos_olabilir', not a.attnotnull,
      'varsayilan', pg_get_expr(d.adbin, d.adrelid),
      'aciklama', col_description(a.attrelid, a.attnum))
    from pg_attribute a
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where a.attrelid = 'public.profiles'::regclass and a.attname = 'monthly_goal' and not a.attisdropped),

  -- Sütuna bağlı kurallar.
  '2_kurallar', (
    select coalesce(jsonb_agg(jsonb_build_object('ad', c.conname, 'tanim', pg_get_constraintdef(c.oid))), '[]'::jsonb)
    from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conrelid = 'public.profiles'::regclass and a.attname = 'monthly_goal'),

  -- Dolu olan değerler: kaç profilde ne var.
  '3_degerler', (
    select jsonb_build_object(
      'profil', count(*),
      'dolu', count(monthly_goal),
      'en_kucuk', min(monthly_goal),
      'en_buyuk', max(monthly_goal))
    from public.profiles),

  -- Adında goal ya da challenge geçen başka tablo, sütun ya da fonksiyon var mı?
  '4_benzer_tablolar', (
    select coalesce(jsonb_agg(n.nspname || '.' || c.relname order by 1), '[]'::jsonb)
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'v', 'm') and n.nspname in ('public', 'private')
      and (c.relname ilike '%challenge%' or c.relname ilike '%goal%')),
  '5_benzer_sutunlar', (
    select coalesce(jsonb_agg(table_name || '.' || column_name order by 1), '[]'::jsonb)
    from information_schema.columns
    where table_schema = 'public' and (column_name ilike '%goal%' or column_name ilike '%challenge%')),
  '6_benzer_fonksiyonlar', (
    select coalesce(jsonb_agg(n.nspname || '.' || p.proname order by 1), '[]'::jsonb)
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and (p.proname ilike '%challenge%' or p.proname ilike '%goal%')),

  -- Son uygulanan migration'lar.
  '7_son_migrationlar', (
    select jsonb_agg(version order by version desc)
    from (select version from supabase_migrations.schema_migrations order by version desc limit 5) v)
)) as step3_oncesi;
