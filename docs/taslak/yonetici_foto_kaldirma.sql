-- TASLAK: supabase/migrations/20261211010000_yonetici_foto_kaldirma.sql olarak taşındı. Push'u
-- kullanıcı çalıştırır.
-- Yönetici, başkalarının gördüğü iki fotoğrafı kaldırabilir: bir okurun profil
-- fotoğrafı ve elle eklenen bir kitabın katalog kapağı. Günlük ve ajanda
-- fotoğrafları zaten gizli; okurun kendi kapak fotoğrafı yalnızca ona görünür.
--
-- Sütun burada boşalır ve eski dosyanın yolu döner; dosyayı telefon Storage
-- API'siyle siler (Supabase storage.objects'ten doğrudan silmeye izin vermez).
-- Storage silerken satırı görmeyi de istediği için yöneticiye avatars ve
-- covers'ta hem görme hem silme izni verilir. İkisi de herkese açık kova,
-- yani görmek yeni bir şey açmaz.

-- ── 1. Profil fotoğrafı ─────────────────────────────────────────────────────
-- Eski yolu döner; yönetici değilse ya da fotoğraf yoksa null.
create or replace function public.admin_remove_avatar(reader uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare old text;
begin
  if not (select public.is_admin()) then return null; end if;
  select avatar_path into old from public.profiles where id = reader;
  if old is null then return null; end if;
  update public.profiles set avatar_path = null where id = reader;
  return old;
end;
$$;

-- ── 2. Elle eklenen kitabın kapağı ──────────────────────────────────────────
-- Kitap katalogda kalır, yalnızca fotoğrafı gider. ISBN'i varsa Open Library
-- kapağı sonra fill_book_cover ile yerine gelebilir.
create or replace function public.admin_remove_book_cover(book text)
returns text
language plpgsql security definer set search_path = '' as $$
declare old text;
begin
  if not (select public.is_admin()) then return null; end if;
  select cover_path into old from public.books where id = book;
  if old is null then return null; end if;
  update public.books set cover_path = null where id = book;
  return old;
end;
$$;

revoke execute on function public.admin_remove_avatar(uuid), public.admin_remove_book_cover(text) from public, anon;
grant execute on function public.admin_remove_avatar(uuid), public.admin_remove_book_cover(text) to authenticated;

-- ── 3. Dosyalar ─────────────────────────────────────────────────────────────
drop policy if exists "Admins see shared pictures" on storage.objects;
create policy "Admins see shared pictures"
  on storage.objects for select to authenticated
  using (bucket_id in ('avatars', 'covers') and (select public.is_admin()));

drop policy if exists "Admins remove shared pictures" on storage.objects;
create policy "Admins remove shared pictures"
  on storage.objects for delete to authenticated
  using (bucket_id in ('avatars', 'covers') and (select public.is_admin()));

-- ── 4. Yönetici listeleri fotoğrafı da göstersin ────────────────────────────
-- Dönen sütunlar değiştiği için fonksiyonlar silinip yeniden kurulur.
drop function if exists public.admin_reports();
create function public.admin_reports()
returns table (
  id uuid, kind text, target_id uuid, reason text, details text, excerpt text,
  reported uuid, reported_name text, reported_handle text, reported_avatar_path text,
  reporter_handle text, created_at timestamptz, reports_on_same int
)
language sql security definer set search_path = '' stable as $$
  select r.id, r.kind, r.target_id, r.reason, r.details, r.excerpt,
         r.reported, coalesce(p.name, ''), p.handle, p.avatar_path, q.handle, r.created_at,
         (select count(*)::int from public.reports s where s.kind = r.kind and s.target_id = r.target_id and s.status = 'open')
  from public.reports r
  left join public.profiles p on p.id = r.reported
  left join public.profiles q on q.id = r.reporter
  where r.status = 'open' and (select public.is_admin())
  order by r.created_at;
$$;

drop function if exists public.admin_books(boolean);
create function public.admin_books(hand_added boolean default false)
returns table (
  id text,
  title text,
  author text,
  readers int,
  reading int,
  added_by text,
  created_at timestamptz,
  cover_path text
)
language sql
security definer set search_path = ''
stable
as $$
  select * from (
    select
      b.id,
      b.title,
      b.author,
      (select count(*)::int from public.user_books u where u.book_id = b.id) as readers,
      (select count(*)::int from public.user_books u where u.book_id = b.id and u.status = 'reading') as reading,
      coalesce(nullif(p.name, ''), p.handle) as added_by,
      b.created_at,
      b.cover_path
    from public.books b
    left join public.profiles p on p.id = b.created_by
    where (select public.is_admin())
      and (not hand_added or b.id ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')
  ) found
  where hand_added or found.readers > 0
  -- Hand-added: newest first. Otherwise: most shelved first.
  order by case when hand_added then 0 else found.readers end desc, found.created_at desc
  limit 50;
$$;

revoke execute on function public.admin_reports(), public.admin_books(boolean) from public, anon;
grant execute on function public.admin_reports(), public.admin_books(boolean) to authenticated;
