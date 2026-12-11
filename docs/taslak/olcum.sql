-- Ölçüm: okurların hangi günler geldiği ve birkaç olay. Olacağı yer:
-- supabase/migrations/20261211030000_olcum.sql
--
-- 1. Günler. Bugüne kadar yalnızca "son görülme" tutuluyordu; her girişte
--    eskisinin üstüne yazıldığı için D1/D7/D30 hesaplanamıyordu. Artık
--    mark_seen() her okurun geldiği günü de yazar (İstanbul saatiyle, okur ve
--    gün başına tek satır). mark_seen'i bütün uygulama sürümleri zaten
--    çağırdığı için toplama bu migration uygulandığı anda herkes için başlar.
--    Geriye dönük veri yoktur: elde olmayanı uydurmamak için eski günler
--    doldurulmaz.
--
-- 2. Olaylar. Sunucunun kendiliğinden bilmediği birkaç an: raf doldu, raftan
--    koliye takas, post-it ya da dekor sınırına takılma. Uygulama track() ile
--    yazar; ad sabit bir listeden, ayrıntı küçük bir JSON. Okunan kitap, yazılan
--    söz gibi içerik tutulmaz.
--
-- Okurlar ikisini de okuyamaz; yalnızca yöneticiler, admin_* fonksiyonlarıyla
-- toplam sayıları görür. Idempotent.

-- ── 1. Geldiği günler ───────────────────────────────────────────────────────
create table if not exists public.user_days (
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  primary key (user_id, day)
);
alter table public.user_days enable row level security;
revoke all on public.user_days from anon, authenticated;
create index if not exists user_days_day on public.user_days (day);

-- İstanbul'daki bugün: gece yarısından sonraki okuma ertesi güne sayılır.
create or replace function private.today_here() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Europe/Istanbul')::date;
$$;

-- Uygulama açılınca ve öne gelince. Günü her seferinde yazmayı dener (aynı gün
-- ikinci kez bir şey değiştirmez); son görülme eskisi gibi saatte bir.
create or replace function public.mark_seen()
returns void
language plpgsql
security definer set search_path = ''
volatile
as $$
declare me uuid := (select auth.uid());
begin
  if me is null then return; end if;
  insert into public.user_days (user_id, day) values (me, private.today_here())
  on conflict do nothing;
  insert into public.user_activity (user_id) values (me)
  on conflict (user_id) do update set last_seen_at = now()
  where public.user_activity.last_seen_at < now() - interval '1 hour';
end;
$$;

-- ── 2. Olaylar ──────────────────────────────────────────────────────────────
create table if not exists public.events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users on delete cascade,
  name text not null check (name in ('shelf_full', 'shelf_swap', 'postit_limit', 'decor_limit')),
  at timestamptz not null default now(),
  props jsonb not null default '{}' check (jsonb_typeof(props) = 'object' and pg_column_size(props) <= 500)
);
alter table public.events enable row level security;
revoke all on public.events from anon, authenticated;
create index if not exists events_user_at on public.events (user_id, at);
create index if not exists events_name_at on public.events (name, at);

-- Bir olayı okurun adına yazar. Bilinmeyen ad ya da büyük ayrıntı sessizce
-- atlanır (uygulama bunun için hata göstermemeli); bir okur saatte en fazla 60
-- olay yazabilir, fazlası da sessizce atlanır.
create or replace function public.track(event text, details jsonb default '{}')
returns void
language plpgsql
security definer set search_path = ''
volatile
as $$
declare me uuid := (select auth.uid());
begin
  if me is null
     or event not in ('shelf_full', 'shelf_swap', 'postit_limit', 'decor_limit')
     or details is null or jsonb_typeof(details) <> 'object' or pg_column_size(details) > 500 then
    return;
  end if;
  if (select count(*) from public.events where user_id = me and at > now() - interval '1 hour') >= 60 then
    return;
  end if;
  insert into public.events (user_id, name, props) values (me, event, details);
end;
$$;
revoke all on function public.track(text, jsonb) from public, anon;
grant execute on function public.track(text, jsonb) to authenticated;

-- ── 3. Yöneticinin gördüğü sayılar ──────────────────────────────────────────
-- Son `days` günün her biri için o gün gelen okur sayısı.
create or replace function public.admin_daily_readers(days int default 30)
returns table (day date, readers int)
language sql security definer set search_path = '' stable as $$
  select d.day::date, (select count(*)::int from public.user_days u where u.day = d.day::date)
  from generate_series(private.today_here() - (least(greatest(days, 1), 366) - 1), private.today_here(), interval '1 day') d(day)
  where (select public.is_admin())
  order by 1;
$$;

-- D1, D7, D30: ölçüm başladıktan sonra kaydolanlardan, kaydolduğu günden n gün
-- sonra yeniden gelenlerin oranı. `eligible` o günü görecek kadar önce
-- kaydolmuş olanlar, `returned` o gün gelenler. Ölçüm başlamadan önce
-- kaydolanlar sayılmaz: onların günleri bilinmiyor.
create or replace function public.admin_retention()
returns table (after_days int, eligible int, returned int)
language sql security definer set search_path = '' stable as $$
  with start as (select min(day) as day from public.user_days),
  joined as (
    select u.id, (u.created_at at time zone 'Europe/Istanbul')::date as day
    from auth.users u, start
    where (u.created_at at time zone 'Europe/Istanbul')::date >= start.day
  )
  select n,
         (select count(*)::int from joined j where j.day + n <= private.today_here()),
         (select count(*)::int from joined j
          where j.day + n <= private.today_here()
            and exists (select 1 from public.user_days d where d.user_id = j.id and d.day = j.day + n))
  from unnest(array[1, 7, 30]) n
  where (select public.is_admin());
$$;

-- Son `days` günde her olaydan kaç tane, kaç ayrı okurdan.
create or replace function public.admin_event_counts(days int default 30)
returns table (name text, times int, readers int)
language sql security definer set search_path = '' stable as $$
  select e.name, count(*)::int, count(distinct e.user_id)::int
  from public.events e
  where e.at > now() - make_interval(days => least(greatest(days, 1), 366))
    and (select public.is_admin())
  group by e.name
  order by 2 desc;
$$;

revoke all on function public.admin_daily_readers(int) from public, anon;
revoke all on function public.admin_retention() from public, anon;
revoke all on function public.admin_event_counts(int) from public, anon;
grant execute on function public.admin_daily_readers(int) to authenticated;
grant execute on function public.admin_retention() to authenticated;
grant execute on function public.admin_event_counts(int) to authenticated;
