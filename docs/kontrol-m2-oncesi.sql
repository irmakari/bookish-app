-- M2'den ÖNCE: veritabanı hazır mı, okurlar güncellemeyi açmış görünüyor mu?
-- YALNIZCA OKUR: tek bir SELECT, hiçbir satırı değiştirmez. Not metni, e-posta
-- ya da kimlik döndürmez; yalnızca sayılar ve politika adları.

select jsonb_pretty(jsonb_build_object(
  '0_ne_zaman', now(),

  '1_son_migrationlar (en sonda 20261205010000 olmalı)', (
    select jsonb_agg(version order by version desc)
    from (select version from supabase_migrations.schema_migrations order by version desc limit 3) v),

  '2_gerekli_fonksiyonlar (hepsi true)', (
    select jsonb_object_agg(f, to_regprocedure(f) is not null)
    from unnest(array['private.is_friend(uuid)', 'private.can_see_library(uuid)', 'private.reached_page(text,integer)',
                      'private.on_shelf(uuid,text)', 'private.shares_current_club_book(uuid,text)']) f),

  '3_bugunku_politikalar (her tabloda "Visible to signed-in readers" ya da "Readers leave post-its" görünmeli)', (
    select jsonb_object_agg(tablename, politikalar)
    from (select tablename, jsonb_agg(policyname || ' [' || cmd || ']' order by policyname) as politikalar
          from pg_policies
          where schemaname = 'public' and tablename in ('notes', 'user_books', 'shelf_layouts', 'postits')
          group by tablename) p),

  -- Güncellemeyi açan okurun izleri. Eski sürüm "shared" yazamaz ve eski not
  -- kartını göstermez; bu yüzden aşağıdakiler yalnızca yeni sürümden gelir.
  '4_guncelleme_izleri', jsonb_build_object(
    'eski_notunu_secen_okur (karttan seçim yaptı)', (
      select count(distinct user_id) from public.notes where not legacy and created_at < '2026-12-04'),
    'eski_notu_hala_secilmemis_okur (M2 sonrası bu notlar gizli kalır)', (
      select count(distinct user_id) from public.notes where legacy),
    'secilmemis_eski_not_adedi', (select count(*) from public.notes where legacy),
    'paylasilan_not_yazan_okur', (select count(distinct user_id) from public.notes where shared),
    'not_yazmis_toplam_okur', (select count(distinct user_id) from public.notes)),

  '5_raf_gorunurlugu (okur sayısı)', (
    select jsonb_object_agg(library_visibility, c)
    from (select library_visibility, count(*) as c from public.profiles group by library_visibility) v)
));
