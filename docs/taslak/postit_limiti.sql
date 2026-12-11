-- Post-it limiti: günde en fazla 10, aynı arkadaşa günde en fazla 3. Olacağı
-- yer: supabase/migrations/20261211040000_postit_limiti.sql
--
-- Sayım postit_kotasi.sql'deki defterden yapılır (silinen not kotayı geri
-- açmaz, düzenleme sayılmaz). Defter şimdiye kadar yalnızca kimin gönderdiğini
-- tutuyordu; artık kime gönderildiğini de tutar. Bu sütundan önceki satırlarda
-- alıcı bilinmez: günlük toplama sayılırlar, arkadaş başına sınıra sayılmazlar
-- (en fazla bir gün sürer).
--
-- Bugün 10'dan fazla bırakmış olan okur yarına kadar yeni not bırakamaz; var
-- olan notları düzenleyebilir ve kaldırabilir. Hiçbir not silinmez. Idempotent.

alter table private.postit_sends add column if not exists to_user uuid references auth.users on delete cascade;
create index if not exists postit_sends_from_to on private.postit_sends (from_user, to_user, sent_at);

create or replace function private.postit_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.postit_sends
  where from_user = new.from_user and sent_at <= now() - interval '1 day';
  if (select count(*) from private.postit_sends where from_user = new.from_user) >= 10 then
    raise exception 'Too many post-its today' using errcode = 'P0001';
  end if;
  if (select count(*) from private.postit_sends where from_user = new.from_user and to_user = new.to_user) >= 3 then
    raise exception 'Too many post-its to this reader today' using errcode = 'P0001';
  end if;
  insert into private.postit_sends (from_user, to_user) values (new.from_user, new.to_user);
  return new;
end;
$$;
-- Trigger (postits_rate_limit, before insert) aynen kalır; yalnızca gövdesi değişti.
