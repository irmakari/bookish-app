-- Admins: who may look over the whole app, and what they see.
--
-- Being an admin is a row in public.admins. No client can read or write that
-- table; rows are added by hand in the SQL editor:
--
--   insert into public.admins (user_id)
--   select id from public.profiles where handle = 'kullanici_adi';
--
-- (Not a flag on profiles: readers may update their own profile row.)
--
-- The admin_* functions below read across every reader, every club and
-- auth.users. Each returns nothing unless the caller is an admin. They are
-- read-only, and they never return e-mail addresses or club chat text.

create table public.admins (
  user_id uuid primary key references auth.users on delete cascade,
  added_at timestamptz not null default now()
);

alter table public.admins enable row level security;
-- No policies: nobody reaches it through the API. The default privileges
-- would grant it to the app's role, so take that back too.
revoke all on public.admins from anon, authenticated;

create function public.is_admin()
returns boolean
language sql
security definer set search_path = ''
stable
as $$
  select exists (select 1 from public.admins where user_id = (select auth.uid()));
$$;

-- When a reader last opened the app. A sign-in is remembered for weeks, so
-- auth.users.last_sign_in_at says little about who is still around. Kept
-- apart from profiles, which every reader can see.
create table public.user_activity (
  user_id uuid primary key references auth.users on delete cascade,
  last_seen_at timestamptz not null default now()
);

alter table public.user_activity enable row level security;
revoke all on public.user_activity from anon, authenticated;

-- Called by the app when it opens or comes back to the front. Writes at most
-- once an hour per reader.
create function public.mark_seen()
returns void
language sql
security definer set search_path = ''
volatile
as $$
  insert into public.user_activity (user_id)
  select (select auth.uid())
  where (select auth.uid()) is not null
  on conflict (user_id) do update set last_seen_at = now()
  where public.user_activity.last_seen_at < now() - interval '1 hour';
$$;

-- The numbers at the top of the admin screen.
create function public.admin_overview()
returns table (
  users int,
  new_this_week int,
  active_day int,
  active_week int,
  signed_in_week int,
  unconfirmed int,
  clubs int,
  posts_week int,
  comments_week int
)
language sql
security definer set search_path = ''
stable
as $$
  select
    (select count(*)::int from auth.users),
    (select count(*)::int from auth.users where created_at > now() - interval '7 days'),
    (select count(*)::int from public.user_activity where last_seen_at > now() - interval '1 day'),
    (select count(*)::int from public.user_activity where last_seen_at > now() - interval '7 days'),
    (select count(*)::int from auth.users where last_sign_in_at > now() - interval '7 days'),
    (select count(*)::int from auth.users where email_confirmed_at is null),
    (select count(*)::int from public.clubs),
    (select count(*)::int from public.posts where created_at > now() - interval '7 days'),
    (select count(*)::int from public.comments where created_at > now() - interval '7 days')
  where (select public.is_admin());
$$;

-- Every reader, most recently around first. Search matches name or handle.
create function public.admin_users(search text default '')
returns table (
  id uuid,
  name text,
  handle text,
  avatar_path text,
  signed_up_at timestamptz,
  last_sign_in_at timestamptz,
  last_seen_at timestamptz,
  confirmed boolean,
  books int,
  posts int,
  clubs int,
  admin boolean
)
language sql
security definer set search_path = ''
stable
as $$
  select
    u.id,
    coalesce(p.name, ''),
    p.handle,
    p.avatar_path,
    u.created_at,
    u.last_sign_in_at,
    a.last_seen_at,
    u.email_confirmed_at is not null,
    (select count(*)::int from public.user_books b where b.user_id = u.id),
    (select count(*)::int from public.posts o where o.user_id = u.id),
    (select count(*)::int from public.club_members m where m.user_id = u.id),
    exists (select 1 from public.admins x where x.user_id = u.id)
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join public.user_activity a on a.user_id = u.id
  where (select public.is_admin())
    and (
      coalesce(trim(search), '') = ''
      or p.name ilike '%' || trim(search) || '%'
      or p.handle ilike '%' || ltrim(trim(search), '@') || '%'
    )
  order by greatest(a.last_seen_at, u.last_sign_in_at, u.created_at) desc nulls last
  limit 300;
$$;

-- Every club, with how lively it is. Counts only: what members wrote stays
-- between them.
create function public.admin_clubs()
returns table (
  id uuid,
  name text,
  color text,
  owner_id uuid,
  owner_name text,
  members int,
  book_id text,
  book_title text,
  messages int,
  notes int,
  last_activity timestamptz,
  created_at timestamptz
)
language sql
security definer set search_path = ''
stable
as $$
  select
    c.id,
    c.name,
    c.color,
    c.owner,
    coalesce(nullif(p.name, ''), p.handle, ''),
    (select count(*)::int from public.club_members m where m.club_id = c.id),
    cb.book_id,
    bk.title,
    (select count(*)::int from public.club_messages x where x.club_id = c.id),
    (select count(*)::int from public.club_notes n join public.club_books b on b.id = n.club_book_id where b.club_id = c.id),
    greatest(
      c.created_at,
      (select max(x.created_at) from public.club_messages x where x.club_id = c.id),
      (select max(n.created_at) from public.club_notes n join public.club_books b on b.id = n.club_book_id where b.club_id = c.id),
      (select max(m.joined_at) from public.club_members m where m.club_id = c.id)
    ),
    c.created_at
  from public.clubs c
  left join public.profiles p on p.id = c.owner
  left join public.club_books cb on cb.club_id = c.id and cb.status = 'current'
  left join public.books bk on bk.id = cb.book_id
  where (select public.is_admin())
  order by 11 desc;
$$;

-- The latest posts and comments together, newest first.
create function public.admin_recent(lim int default 50)
returns table (
  kind text,
  id uuid,
  post_id uuid,
  post_kind text,
  user_id uuid,
  name text,
  handle text,
  body text,
  book_title text,
  created_at timestamptz
)
language sql
security definer set search_path = ''
stable
as $$
  select * from (
    select 'post' as kind, o.id, o.id as post_id, o.kind as post_kind, o.user_id, coalesce(p.name, '') as name, p.handle, o.body, b.title as book_title, o.created_at
    from public.posts o
    left join public.profiles p on p.id = o.user_id
    left join public.books b on b.id = o.book_id
    union all
    select 'comment', c.id, c.post_id, o.kind, c.user_id, coalesce(p.name, ''), p.handle, c.body, b.title, c.created_at
    from public.comments c
    join public.posts o on o.id = c.post_id
    left join public.profiles p on p.id = c.user_id
    left join public.books b on b.id = o.book_id
  ) recent
  where (select public.is_admin())
  order by recent.created_at desc
  limit least(greatest(coalesce(lim, 50), 1), 200);
$$;

-- Books: the most shelved, or the ones readers typed in by hand (their ids
-- are made on the phone, so they look like uuids; search results start with
-- isbn-, gb- or ol-, and the built-in catalogue uses slugs).
create function public.admin_books(hand_added boolean default false)
returns table (
  id text,
  title text,
  author text,
  readers int,
  reading int,
  added_by text,
  created_at timestamptz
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
      b.created_at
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

-- Functions are callable by everyone by default; these are for signed-in
-- readers only, and the admin_* ones return nothing to anyone but admins.
revoke execute on function
  public.is_admin(), public.mark_seen(), public.admin_overview(),
  public.admin_users(text), public.admin_clubs(), public.admin_recent(int),
  public.admin_books(boolean)
from public, anon;

grant execute on function
  public.is_admin(), public.mark_seen(), public.admin_overview(),
  public.admin_users(text), public.admin_clubs(), public.admin_recent(int),
  public.admin_books(boolean)
to authenticated;
