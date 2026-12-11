-- Kulüp sahibi onarımı (inceleme, 2026-12-11: P1-5).
-- TASLAK: push'tan hemen önce supabase/migrations/20261212005000_kulup_sahibi_onarimi.sql
-- olarak taşınır. Push'u kullanıcı çalıştırır.
--
-- Doğru sıra (hepsi aynı `db push` içinde):
--   20261211040000_postit_limiti          (zaten migrations'da)
--   20261211050000_kulup_limiti           (zaten migrations'da)
--   20261212000000_kulup_ve_katalog_guvenligi
--   20261212005000_kulup_sahibi_onarimi   (bu dosya)
--   20261212010000_moderasyon
--   20261212020000_moderasyon_ek
-- kulup_limiti zaten commit'li ve dosya sırasında önce geliyor. İkisi aynı
-- push'ta gittiğinde arada bir okur isteği girmez; yine de daha önce `owner`
-- sütunu değiştirilmiş kulüp varsa bu dosya onu düzeltir.
--
-- Neden güvenli: kulüp sahipliği `club_members.role = 'owner'` satırında da
-- tutulur. O satırı yalnızca create_club yazar (club_members'ta okur için
-- insert ya da update izni hiç olmadı), devretme yok. `clubs.owner` ise
-- 20261212000000'a kadar sahibin kendisi tarafından değiştirilebiliyordu.
-- Yalnızca tam bir 'owner' üyesi olan ve `owner`'ı ondan farklı kulüpler
-- düzeltilir; sahip üyesi olmayan ya da birden çok olan kulüplere dokunulmaz,
-- sayıları bildirilir. Silme yok, yalnızca `owner` güncellenir. İkinci kez
-- çalıştırıldığında düzeltecek bir şey bulmaz.

do $$
declare fixed int; unclear int;
begin
  with sole as (
    select m.club_id, (array_agg(m.user_id))[1] as user_id
    from public.club_members m
    where m.role = 'owner'
    group by m.club_id
    having count(*) = 1
  )
  update public.clubs c set owner = s.user_id
  from sole s
  where s.club_id = c.id and c.owner is distinct from s.user_id;
  get diagnostics fixed = row_count;

  select count(*) into unclear from public.clubs c
  where (select count(*) from public.club_members m where m.club_id = c.id and m.role = 'owner') <> 1;

  raise notice 'kulüp sahibi onarımı: % kulüp düzeltildi, % kulübün sahip üyesi belirsiz (dokunulmadı)', fixed, unclear;
end;
$$;
