-- Step 5: reading lists. A reader keeps named lists of books, each shown
-- as a glass ledge of covers, with an optional note on why a book is there.
-- Each list is seen by everyone signed in, by friends (people who follow
-- each other), or by its owner alone; new lists start private. The wish
-- list (public.wishlist) is a separate thing and is left as it is.

-- ── 1. Tables ───────────────────────────────────────────────────────────────
create table public.lists (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 60),
  about text not null default '' check (char_length(about) <= 200),
  -- The tint of the list's glass ledge.
  color text not null default 'oak' check (color in ('oak', 'forest', 'brass', 'ink')),
  visibility text not null default 'private' check (visibility in ('public', 'friends', 'private')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index lists_owner on public.lists (owner, created_at);

create table public.list_items (
  list_id uuid not null references public.lists on delete cascade,
  book_id text not null references public.books on delete cascade,
  -- Why the book is on the list, in the owner's words.
  note text not null default '' check (char_length(note) <= 280),
  position int not null default 0,
  added_at timestamptz not null default now(),
  primary key (list_id, book_id)
);

-- ── 2. Who may see a list, outside the API ──────────────────────────────────
-- Security definer so list_items' policies can ask about lists without
-- depending on lists' own policies.
create function private.can_see_list(list uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.lists l
    where l.id = list
      and (l.owner = (select auth.uid())
           or l.visibility = 'public'
           or (l.visibility = 'friends' and private.is_friend(l.owner)))
  );
$$;

create function private.owns_list(list uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lists l where l.id = list and l.owner = (select auth.uid()));
$$;

revoke all on function private.can_see_list(uuid), private.owns_list(uuid) from public, anon;
grant execute on function private.can_see_list(uuid), private.owns_list(uuid) to authenticated;

-- ── 3. Row level security ───────────────────────────────────────────────────
alter table public.lists enable row level security;
alter table public.list_items enable row level security;

create policy "Lists as their owner allows"
  on public.lists for select to authenticated
  using (owner = (select auth.uid())
         or visibility = 'public'
         or (visibility = 'friends' and private.is_friend(owner)));

create policy "Readers make their own lists"
  on public.lists for insert to authenticated
  with check (owner = (select auth.uid()));

create policy "Owners change their lists"
  on public.lists for update to authenticated
  using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()));

create policy "Owners delete their lists"
  on public.lists for delete to authenticated
  using (owner = (select auth.uid()));

create policy "List books as the list allows"
  on public.list_items for select to authenticated
  using ((select private.can_see_list(list_id)));

create policy "Owners add books to their lists"
  on public.list_items for insert to authenticated
  with check ((select private.owns_list(list_id)));

create policy "Owners change books on their lists"
  on public.list_items for update to authenticated
  using ((select private.owns_list(list_id)))
  with check ((select private.owns_list(list_id)));

create policy "Owners take books off their lists"
  on public.list_items for delete to authenticated
  using ((select private.owns_list(list_id)));

-- ── 4. Limits ───────────────────────────────────────────────────────────────
-- Up to 100 lists a reader and 300 books a list: plenty for a person,
-- a ceiling for a script.
create function private.list_limits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'lists' then
    if (select count(*) from public.lists where owner = new.owner) >= 100 then
      raise exception 'Too many lists' using errcode = 'P0001';
    end if;
  elsif (select count(*) from public.list_items where list_id = new.list_id) >= 300 then
    raise exception 'Too many books on this list' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

revoke all on function private.list_limits() from public, anon;

create trigger lists_limit before insert on public.lists
  for each row execute function private.list_limits();
create trigger list_items_limit before insert on public.list_items
  for each row execute function private.list_limits();

-- Keeps the list's updated_at moving with its own edits.
create function private.touch_list() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.touch_list() from public, anon;

create trigger lists_touch before update on public.lists
  for each row execute function private.touch_list();
