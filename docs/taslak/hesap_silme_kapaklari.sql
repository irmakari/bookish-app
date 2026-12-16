-- Hesap silmede bırakılan kapakların sahipliği.
--
-- delete-account, okurun elle eklediği ve başka birinin rafında da duran
-- kitapların kapaklarını bırakır: kitap ortak katalogda kalır, kapağı da.
-- Bu dosyaların storage.objects satırında sahip hâlâ silinen okurdur.
-- Supabase, Storage'da dosyası olan bir auth kullanıcısının silinmesine izin
-- vermez (storage.objects.owner → auth.users). Öyleyse böyle bir okur
-- hesabını hiç silemez: her denemede "failed" alır.
--
-- Fonksiyon bırakılan kapakların sahipliğini kaldırır, böylece silme
-- tamamlanır. Dosyalar yerinde kalır, herkese açık adresleri değişmez. Yalnızca
-- okurun kendi klasöründeki covers dosyalarına dokunur ve yalnızca service
-- role (delete-account) çağırabilir.
--
-- Sıra: önce bu migration, sonra delete-account fonksiyonunun yeni sürümü.
-- Fonksiyon önce giderse, kapağı başkasının rafında duran okurlar migration
-- gelene kadar hesabını silemez.

create or replace function public.release_kept_covers(reader uuid, paths text[])
returns integer
language sql
security invoker
set search_path = ''
as $$
  with released as (
    update storage.objects
       set owner = null, owner_id = null
     where bucket_id = 'covers'
       and name = any (paths)
       and (storage.foldername(name))[1] = reader::text
    returning 1
  )
  select count(*)::integer from released;
$$;

revoke execute on function public.release_kept_covers(uuid, text[]) from public, anon, authenticated;
grant execute on function public.release_kept_covers(uuid, text[]) to service_role;
