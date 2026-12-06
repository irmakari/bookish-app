-- Kayıtta kullanıcı adı kontrolü
--
-- public.username_available(name) içinde `name`, parametre yerine
-- profiles.name sütununa gidiyordu (SQL fonksiyonunda sütun adı parametreyi
-- gölgeler). Sorgu böylece "adı, kullanıcı adının küçük harflisiyle aynı olan
-- bir profil var mı" diye soruyordu: böyle tek bir okur olunca her ad
-- "alınmış" görünüyor, kayıt olunamıyor.
--
-- Parametreye sırasıyla ($1) bakılıyor; adı değişmiyor, çünkü uygulama
-- { name } diye gönderiyor. Yetkiler (anon, authenticated) olduğu gibi kalır.

create or replace function public.username_available(name text)
returns boolean
language sql
security definer set search_path = ''
stable
as $$
  select not exists (select 1 from public.profiles p where p.handle = lower($1));
$$;
