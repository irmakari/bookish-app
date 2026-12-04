-- Bookish: Bölüm 0 kontrolleri (docs/rls-onerisi.md), salt okunur.
--
-- Tek bir SELECT'tir. Hiçbir satırı, şemayı ya da yetkiyi değiştirmez, ve
-- yan etkisi olan hiçbir fonksiyon çağırmaz (delete_account dahil). Sonuç
-- tek bir JSON hücresidir.
--
-- Supabase Dashboard → SQL Editor'da: dosyanın tamamını yapıştır, "Run".
-- psql ile, okumayı veritabanı düzeyinde de zorlayarak:
--   PGOPTIONS='-c default_transaction_read_only=on' psql "<bağlantı>" -f docs/kontroller-salt-okunur.sql
--
-- Not metni, e-posta ya da dosya içeriği döndürmez. Kullanıcı kimlikleri
-- yalnızca ilk 8 karakteriyle görünür.

with
local_md5 (name, md5) as (
  -- Migration dosyalarındaki fonksiyon gövdelerinin md5'i (2026-12-04);
  -- production'daki gövde aynı mı diye bakmak için.
  values
    ('handle_new_user', 'a1260a82192e8ab7cf3d8581ae0bb4f7'), ('username_available', '2ccc707b8150cba13aa7de660fa20805'),
    ('delete_account', '79d895780bbfaf6d3965fee683749321'), ('is_club_member', '1ca0f16afdb54f47aa36952cc8055a50'),
    ('is_club_owner', 'f9a552d3884f877411d2e02e4ef90e3a'), ('start_club_book', 'b5dc296988220488b70ec1b2fcfa2ce1'),
    ('create_club', '7412f6027aeafb1672b9f3c1884fc054'), ('club_preview', 'bb9f0f05e69ca517d31df8789f5950b5'),
    ('join_club', '0d3188d8e4ba20c37c6028c1ab77a5ed'), ('is_admin', '07d86154405748dd49eb611af8d37c34'),
    ('mark_seen', 'f8719ad5fbda4d1a0315eb47503a4e42'), ('admin_overview', '8796187f4492a39afd2fc206c1b941cf'),
    ('admin_users', '55d9824d9419ed3101edce3bdc250e55'), ('admin_clubs', '515228e47197b519c448788679c980e6'),
    ('admin_recent', 'a46d76783db7cbd3826f846bd539a8af'), ('admin_books', 'b8871d4b335983a3f8d4a52e63e952e4'),
    ('is_admin_account', '12b723ae2e3ffc6fd355df90925ef90a'), ('fill_book_cover', '951570e87543fa4da211f3e597a84a6e')
),
fns as (
  select p.oid, n.nspname, p.proname, p.prosecdef, p.proconfig, p.proacl, p.prosrc,
         pg_get_userbyid(p.proowner) as owner,
         (select r.rolbypassrls from pg_roles r where r.oid = p.proowner) as owner_bypassrls,
         (select r.rolsuper from pg_roles r where r.oid = p.proowner) as owner_super
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosecdef
),
mutual as (
  select a.follower as a, a.followee as b
  from public.follows a
  join public.follows b on b.follower = a.followee and b.followee = a.follower
),
size_of as (
  select o.bucket_id, o.name, (o.metadata->>'size')::bigint as bytes, o.metadata->>'mimetype' as mime
  from storage.objects o
),
limits (bucket_id, max_bytes) as (
  values ('covers', 3 * 1024 * 1024), ('avatars', 15 * 1024 * 1024), ('journal', 15 * 1024 * 1024)
)
select jsonb_pretty(jsonb_build_object(

  '0_ne_zaman', now(),

  -- 1. Roller, açık şemalar, SECURITY DEFINER fonksiyonları ------------------
  '1a_roller', (
    select jsonb_agg(jsonb_build_object('rol', rolname, 'superuser', rolsuper, 'bypassrls', rolbypassrls) order by rolname)
    from pg_roles where rolname in ('postgres', 'authenticated', 'anon', 'service_role', 'authenticator', 'supabase_admin')),

  '1b_api_ayarlari', (
    select jsonb_agg(jsonb_build_object('rol', rolname, 'ayarlar', rolconfig) order by rolname)
    from pg_roles where rolname in ('authenticator', 'authenticated', 'anon')),

  '1c_private_semasi_var_mi', exists (select 1 from pg_namespace where nspname = 'private'),

  '1d_definer_fonksiyonlar', (
    select jsonb_agg(jsonb_build_object(
      'ad', f.nspname || '.' || f.proname,
      'sahip', f.owner, 'sahip_rls_atliyor', f.owner_bypassrls, 'sahip_superuser', f.owner_super,
      'ayarlar', f.proconfig,
      'public_execute', f.proacl is null or exists (select 1 from aclexplode(f.proacl) x where x.grantee = 0 and x.privilege_type = 'EXECUTE'),
      'anon_execute', has_function_privilege('anon', f.oid, 'EXECUTE'),
      'authenticated_execute', has_function_privilege('authenticated', f.oid, 'EXECUTE'),
      'govde_migration_ile_ayni', (select md5(f.prosrc) = l.md5 from local_md5 l where l.name = f.proname)
    ) order by f.proname)
    from fns f),

  '1e_tablolar_rls', (
    select jsonb_agg(jsonb_build_object('tablo', c.relname, 'rls', c.relrowsecurity,
             'politika_sayisi', (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname))
           order by c.relname)
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'),

  '1f_m1_on_kosullari', jsonb_build_object(
    'calistiran_rol', current_user,
    'sema_olusturabilir', has_database_privilege(current_user, current_database(), 'CREATE'),
    'storage_buckets_guncelleyebilir', has_table_privilege(current_user, 'storage.buckets', 'UPDATE'),
    'books_kapak_kurali_var', exists (select 1 from pg_constraint where conname = 'books_cover_url_check'),
    'fill_book_cover_yuklu', exists (select 1 from pg_proc where proname = 'fill_book_cover')),

  -- 3. Post-it kopyaları -------------------------------------------------------
  '3_postit', (
    select jsonb_build_object(
      'toplam', (select count(*) from public.postits),
      'kopya_grup', count(*),
      'fazla_satir', coalesce(sum(n - 1), 0),
      'ornekler', coalesce(jsonb_agg(jsonb_build_object('gonderen', left(from_user::text, 8), 'alan', left(to_user::text, 8), 'kitap', book_id, 'adet', n)) filter (where rn <= 20), '[]'))
    from (select from_user, to_user, book_id, count(*) as n, row_number() over () as rn
          from public.postits group by 1, 2, 3 having count(*) > 1) d),

  -- 4. Kapak adresleri ---------------------------------------------------------
  '4_kapaklar', (
    select jsonb_build_object(
      'kitap_toplam', count(*),
      'cover_url_yok', count(*) filter (where cover_url is null),
      'open_library', count(*) filter (where cover_url ~ '^https://covers\.openlibrary\.org/'),
      'google_books', count(*) filter (where cover_url ~ '^https://books\.google\.com/'),
      'googleusercontent', count(*) filter (where cover_url ~ '^https://books\.googleusercontent\.com/'),
      'diger_https', count(*) filter (where cover_url ~ '^https://' and cover_url !~ '^https://(covers\.openlibrary\.org|books\.google\.com|books\.googleusercontent\.com)/'),
      'https_olmayan', count(*) filter (where cover_url is not null and cover_url !~ '^https://'),
      'storage_kapagi (cover_path)', count(*) filter (where cover_path is not null),
      'diger_liste', (select coalesce(jsonb_agg(jsonb_build_object('kitap', b.id, 'adres', b.cover_url)), '[]')
                      from public.books b
                      where b.cover_url is not null
                        and b.cover_url !~ '^https://(covers\.openlibrary\.org|books\.google\.com|books\.googleusercontent\.com)/'))
    from public.books),

  -- 5. Storage -----------------------------------------------------------------
  '5a_bucketlar', (
    select jsonb_agg(jsonb_build_object('bucket', b.id, 'public', b.public,
             'su_anki_boyut_siniri', b.file_size_limit, 'su_anki_mime_siniri', b.allowed_mime_types) order by b.id)
    from storage.buckets b),

  '5b_dosyalar', (
    select jsonb_agg(jsonb_build_object(
             'bucket', s.bucket_id, 'adet', s.n, 'toplam_mb', s.total_mb, 'en_buyuk_mb', s.max_mb, 'p99_mb', s.p99_mb,
             '5mb_ustu', s.over5, 'mime', s.mimes) order by s.bucket_id)
    from (select bucket_id, count(*) as n,
                 round(sum(bytes) / 1048576.0, 2) as total_mb,
                 round(max(bytes) / 1048576.0, 2) as max_mb,
                 round((percentile_cont(0.99) within group (order by bytes) / 1048576.0)::numeric, 2) as p99_mb,
                 count(*) filter (where bytes > 5 * 1024 * 1024) as over5,
                 (select jsonb_object_agg(coalesce(m.mime, '(yok)'), m.k)
                    from (select mime, count(*) as k from size_of z where z.bucket_id = so.bucket_id group by mime) m) as mimes
          from size_of so group by bucket_id) s),

  '5c_onerilen_siniri_asanlar', (
    select coalesce(jsonb_agg(jsonb_build_object('bucket', s.bucket_id,
             'dosya', left(s.name, 8) || '…/' || split_part(s.name, '/', 2),
             'mb', round(s.bytes / 1048576.0, 2), 'mime', s.mime) order by s.bytes desc), '[]')
    from size_of s join limits l on l.bucket_id = s.bucket_id
    where s.bytes > l.max_bytes),

  '5d_izin_disi_mime', (
    select coalesce(jsonb_agg(jsonb_build_object('bucket', bucket_id, 'mime', mime, 'adet', n)), '[]')
    from (select bucket_id, mime, count(*) as n from size_of
          where bucket_id in ('covers', 'avatars', 'journal')
            and coalesce(mime, '') not in ('image/jpeg', 'image/png', 'image/webp')
          group by 1, 2) x),

  '5e_sahipsiz_klasorler', (
    -- Hesabı artık olmayan kullanıcıların klasörlerinde kalan dosyalar.
    select coalesce(jsonb_object_agg(bucket_id, n), '{}')
    from (select o.bucket_id, count(*) as n from storage.objects o
          where not exists (select 1 from auth.users u where u.id::text = split_part(o.name, '/', 1))
          group by 1) x),

  -- 6. Notlar ------------------------------------------------------------------
  '6_notlar', jsonb_build_object(
    'toplam_not (hepsi legacy olur)', (select count(*) from public.notes),
    'yazan_kisi', (select count(distinct user_id) from public.notes),
    'takipcisi_olan_yazarin_notlari (bugun birine gorunebilir)',
      (select count(*) from public.notes n where exists (select 1 from public.follows f where f.followee = n.user_id)),
    'karsilikli_arkadasi_olan_yazarin_notlari (paylasirsa gorunmeye devam eder)',
      (select count(*) from public.notes n where exists (select 1 from mutual m where m.a = n.user_id)),
    'takipcisi_olup_arkadasi_olmayan_yazarin_notlari (paylassa bile kimse goremez)',
      (select count(*) from public.notes n
        where exists (select 1 from public.follows f where f.followee = n.user_id)
          and not exists (select 1 from mutual m where m.a = n.user_id)),
    'kart_gorecek_kisi', (select count(distinct user_id) from public.notes),
    'kisi_basi_en_cok_not', (select max(c) from (select count(*) as c from public.notes group by user_id) x)),

  -- 7. delete_account ----------------------------------------------------------
  '7_delete_account', (
    select jsonb_build_object(
      'var', count(*) > 0,
      'sahip', max(f.owner), 'sahip_superuser', bool_or(f.owner_super), 'sahip_rls_atliyor', bool_or(f.owner_bypassrls),
      'ayarlar', max(f.proconfig::text),
      'acl', max(f.proacl::text),
      'anon_execute', bool_or(has_function_privilege('anon', f.oid, 'EXECUTE')),
      'authenticated_execute', bool_or(has_function_privilege('authenticated', f.oid, 'EXECUTE')),
      'govde_migration_ile_ayni', bool_and(md5(f.prosrc) = '79d895780bbfaf6d3965fee683749321'))
    from fns f where f.nspname = 'public' and f.proname = 'delete_account'),

  -- 8. Yeni politikaların erişimi kesebileceği durumlar -------------------------
  '8_erisim', jsonb_build_object(
    'takip_kenari', (select count(*) from public.follows),
    'karsilikli_cift', (select count(*) / 2 from mutual),
    'tek_tarafli_takip (rafi friends olunca goremeyecek takipci)',
      (select count(*) from public.follows f where not exists (select 1 from mutual m where m.a = f.follower and m.b = f.followee)),
    'takipcisi_var_arkadasi_yok_kisi (rafi kimseye gorunmez olur)',
      (select count(*) from public.profiles p
        where exists (select 1 from public.follows f where f.followee = p.id)
          and not exists (select 1 from mutual m where m.a = p.id)),
    'profilsiz_hesap', (select count(*) from auth.users u where not exists (select 1 from public.profiles p where p.id = u.id)),
    'kulupte_arkadas_olmayan_uye_cifti (ilerleme RPC ya da gecici politikayla)',
      (select count(*) from public.club_members x join public.club_members y on y.club_id = x.club_id and y.user_id > x.user_id
        where not exists (select 1 from mutual m where m.a = x.user_id and m.b = y.user_id)),
    'kulup_kitabi_rafinda_olmayan_uye',
      (select count(*) from public.club_books cb join public.club_members m on m.club_id = cb.club_id
        where cb.status = 'current'
          and not exists (select 1 from public.user_books ub where ub.user_id = m.user_id and ub.book_id = cb.book_id)),
    'postit_arkadas_olmayana (okunur kalir, duzenlenirse silinir)',
      (select count(*) from public.postits p where not exists (select 1 from mutual m where m.a = p.from_user and m.b = p.to_user)),
    'postit_alicinin_rafinda_olmayan_kitaba',
      (select count(*) from public.postits p
        where not exists (select 1 from public.user_books ub where ub.user_id = p.to_user and ub.book_id = p.book_id)),
    'elle_eklenen_ve_baskasinin_rafinda_kitap (duzenleme kilitlenir)',
      (select count(*) from public.books b
        where b.id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
          and exists (select 1 from public.user_books ub where ub.book_id = b.id and ub.user_id is distinct from b.created_by)),
    'aramadan_gelen_kitap (istemciden duzenlenemez olur)',
      (select count(*) from public.books b where b.id !~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
    'kisi_basi_en_cok_satir', jsonb_build_object(
      'user_books', (select max(c) from (select count(*) as c from public.user_books group by user_id) x),
      'reading_sessions', (select max(c) from (select count(*) as c from public.reading_sessions group by user_id) x),
      'notes', (select max(c) from (select count(*) as c from public.notes group by user_id) x))
  )
)) as rapor;
