-- Ajanda: a reader's planner, kept like a book. The photo of its cover, and
-- when they have one, the photo of its first spread (the intro page they
-- decorated). Drafted as docs/taslak/ajanda.sql.
--
-- The photos are private: only the owner sees them, until they choose to
-- share the intro page. Sharing is one switch on the planner (shared); the
-- server keeps a feed post in step with it, so the post can neither be made
-- by hand nor outlive the switch. Removing the post (the owner, or an admin
-- after a report) turns the switch off again.
--
-- Old app versions never read planners, and they skip posts whose book they
-- cannot find, so a planner post is simply not shown to them.
--
-- Idempotent.

-- ── 1. Planners ───────────────────────────────────────────────────────────

create table if not exists public.planners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  year int check (year between 2000 and 2100),
  cover_path text not null check (char_length(cover_path) <= 200),
  spine text not null default '#1F2A36' check (spine ~ '^#[0-9A-Fa-f]{6}$'),
  spread_path text check (char_length(spread_path) <= 200),
  shared boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Only an intro page can be shared.
  constraint planners_share_needs_spread check (not shared or spread_path is not null),
  -- Photos sit in the owner's own folder.
  constraint planners_own_folder check (
    split_part(cover_path, '/', 1) = user_id::text
    and (spread_path is null or split_part(spread_path, '/', 1) = user_id::text))
);

create index if not exists planners_user on public.planners (user_id, created_at);

alter table public.planners enable row level security;
revoke all on public.planners from anon;
grant select, insert, delete on public.planners to authenticated;
revoke update on public.planners from authenticated;
grant update (title, year, cover_path, spine, spread_path, shared) on public.planners to authenticated;

drop policy if exists "Owner and shared intro pages" on public.planners;
create policy "Owner and shared intro pages"
  on public.planners for select to authenticated
  using (user_id = (select auth.uid()) or (shared and not private.blocked_between(user_id)));

drop policy if exists "Owner adds" on public.planners;
create policy "Owner adds"
  on public.planners for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Owner changes" on public.planners;
create policy "Owner changes"
  on public.planners for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Owner removes" on public.planners;
create policy "Owner removes"
  on public.planners for delete to authenticated
  using (user_id = (select auth.uid()));

-- At most a few planners each: one a year is the usual, a spare or two for
-- a second notebook.
create or replace function private.planner_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.planners where user_id = new.user_id) >= 20 then
    raise exception 'Too many planners' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists planner_limit on public.planners;
create trigger planner_limit before insert on public.planners
  for each row execute function private.planner_limit();

create or replace function private.planner_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists planner_touch on public.planners;
create trigger planner_touch before update on public.planners
  for each row execute function private.planner_touch();

-- ── 2. The feed post that goes with a shared intro page ───────────────────

alter table public.posts add column if not exists planner_id uuid references public.planners on delete cascade;

alter table public.posts drop constraint if exists posts_kind_check;
alter table public.posts add constraint posts_kind_check
  check (kind in ('quote', 'review', 'update', 'started', 'finished', 'shelf', 'planner'));

alter table public.posts drop constraint if exists posts_planner_shape;
alter table public.posts add constraint posts_planner_shape
  check ((kind = 'planner') = (planner_id is not null));

create unique index if not exists posts_one_per_planner on public.posts (planner_id) where planner_id is not null;

-- Readers write their own posts as before, but never a planner post: those
-- come from the switch on the planner.
drop policy if exists "Planner posts come from the planner" on public.posts;
create policy "Planner posts come from the planner"
  on public.posts as restrictive for insert to authenticated
  with check (kind <> 'planner' and planner_id is null);

create or replace function private.planner_post() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.shared and (tg_op = 'INSERT' or not old.shared) then
    insert into public.posts (user_id, kind, planner_id)
    values (new.user_id, 'planner', new.id)
    on conflict (planner_id) where planner_id is not null do nothing;
  elsif not new.shared and tg_op = 'UPDATE' and old.shared then
    delete from public.posts where planner_id = new.id;
  end if;
  return null;
end;
$$;

drop trigger if exists planner_post on public.planners;
create trigger planner_post after insert or update of shared on public.planners
  for each row execute function private.planner_post();

-- The post removed (by its writer, or by an admin): the intro page is no
-- longer shared.
create or replace function private.planner_unshare() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.planners set shared = false where id = old.planner_id and shared;
  return null;
end;
$$;

drop trigger if exists planner_unshare on public.posts;
create trigger planner_unshare after delete on public.posts
  for each row when (old.planner_id is not null) execute function private.planner_unshare();

-- ── 3. Photos ─────────────────────────────────────────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('planners', 'planners', false, 15 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Whether a planner photo belongs to an intro page its owner shared, and
-- the one asking is not blocked by them (or blocking them).
create or replace function private.planner_photo_shared(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.planners p
    where p.shared
      and object_name in (p.cover_path, p.spread_path)
      and not private.blocked_between(p.user_id));
$$;

revoke all on function private.planner_limit(), private.planner_touch(), private.planner_post(),
  private.planner_unshare(), private.planner_photo_shared(text) from public, anon;
grant execute on function private.planner_photo_shared(text) to authenticated;

drop policy if exists "Planner photos: own folder in" on storage.objects;
create policy "Planner photos: own folder in"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'planners' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Planner photos: own folder replaced" on storage.objects;
create policy "Planner photos: own folder replaced"
  on storage.objects for update to authenticated
  using (bucket_id = 'planners' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Planner photos: own folder out" on storage.objects;
create policy "Planner photos: own folder out"
  on storage.objects for delete to authenticated
  using (bucket_id = 'planners' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Planner photos: owner and shared intro pages" on storage.objects;
create policy "Planner photos: owner and shared intro pages"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'planners'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or private.planner_photo_shared(name)));
