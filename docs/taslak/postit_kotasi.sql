-- Post-it kotası ve düzenleme. Olacağı yer:
-- supabase/migrations/20261211020000_postit_kotasi.sql
--
-- İki hata:
--
-- 1. Günlük sınır (30) "son 24 saatte bırakılmış ve hâlâ duran" notları
--    sayıyordu. Alıcı notu silince (ya da engelleme/şikâyetle silinince) kota
--    geri açılıyordu. Artık her gönderim ayrı bir deftere yazılır ve sınır o
--    defterden sayılır; not silinse de gönderim sayılmış kalır. Defter yalnızca
--    son bir günü tutar, eskisi her gönderimde temizlenir.
--
-- 2. Düzenleme önce eski notu silip sonra yenisini ekliyordu. Ekleme sınıra
--    takılınca eski not kayboluyordu. Artık leave_postit() var olan notu
--    yerinde günceller (kotadan yemez, bildirim de göndermez); not yoksa yenisini
--    ekler. Tek çağrı, tek işlem: ya olur ya hiçbir şey değişmez.
--
-- Eski uygulama sürümleri sil+ekle yapmaya devam eder; onlar için yalnızca
-- 1. düzeltme geçerlidir. Yeni uygulama leave_postit()'i çağırdığı için bu
-- migration OTA'dan ÖNCE uygulanmalı. Idempotent.

-- ── 1. Gönderim defteri ─────────────────────────────────────────────────────
do $$
begin
  if to_regclass('private.postit_sends') is null then
    create table private.postit_sends (
      from_user uuid not null references auth.users on delete cascade,
      sent_at timestamptz not null default now()
    );
    create index postit_sends_from on private.postit_sends (from_user, sent_at);
    -- Bugünkü kota sıfırlanmasın: son bir günde bırakılıp hâlâ duranlar deftere
    -- geçer. (Silinmiş olanları bilmenin yolu yok.)
    insert into private.postit_sends (from_user, sent_at)
    select from_user, created_at from public.postits where created_at > now() - interval '1 day';
  end if;
end;
$$;
-- Okurlar defteri göremez; yalnızca aşağıdaki trigger yazar.
revoke all on private.postit_sends from public, anon, authenticated;

create or replace function private.postit_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.postit_sends
  where from_user = new.from_user and sent_at <= now() - interval '1 day';
  if (select count(*) from private.postit_sends where from_user = new.from_user) >= 30 then
    raise exception 'Too many post-its today' using errcode = 'P0001';
  end if;
  insert into private.postit_sends (from_user) values (new.from_user);
  return new;
end;
$$;
-- Trigger (postits_rate_limit, before insert) aynen kalır; yalnızca gövdesi değişti.

-- ── 2. Yerinde düzenleme ────────────────────────────────────────────────────
-- Okur yalnızca kendi notunun yazısını ve rengini değiştirebilir; kime ve
-- hangi kitaba bırakıldığı değişmez. Arkadaşlık bittiyse ya da kitap artık
-- rafında değilse düzenleme de olmaz (eklemedeki kuralın aynısı).
revoke update on public.postits from anon, authenticated;
grant update (body, color) on public.postits to authenticated;

drop policy if exists "Writer edits a post-it" on public.postits;
create policy "Writer edits a post-it"
  on public.postits for update to authenticated
  using (from_user = (select auth.uid()))
  with check (from_user = (select auth.uid())
              and private.is_friend(to_user)
              and private.on_shelf(to_user, book_id));

-- Bir arkadaşın kitabına not bırakır ya da oradaki notunu değiştirir.
-- Okurun kendi yetkileriyle çalışır (security invoker): arkadaşlık, raf ve
-- engelleme kuralları aynen uygulanır. Notun kimliğini döner. note_id yalnızca
-- yeni not eklenirken kullanılır, uygulamadaki kimlik sunucuyla aynı kalsın diye.
create or replace function public.leave_postit(note_id uuid, to_reader uuid, book text, words text, colour text)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare kept uuid;
begin
  update public.postits set body = words, color = colour
  where from_user = (select auth.uid()) and to_user = to_reader and book_id = book
  returning id into kept;
  if found then return kept; end if;
  insert into public.postits (id, from_user, to_user, book_id, body, color)
  values (coalesce(note_id, gen_random_uuid()), (select auth.uid()), to_reader, book, words, colour)
  returning id into kept;
  return kept;
end;
$$;
revoke all on function public.leave_postit(uuid, uuid, text, text, text) from public, anon;
grant execute on function public.leave_postit(uuid, uuid, text, text, text) to authenticated;
