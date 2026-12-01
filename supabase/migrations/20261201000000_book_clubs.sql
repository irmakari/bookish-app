-- Book clubs: a few friends reading one book together.
--
-- Unlike the rest of the app, a club is not public: only its members see
-- who is in it, which book it is on and what was said about it. Readers get
-- in with the club's invite code, through join_club(); nobody adds
-- themselves to a club's members directly.

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  about text not null default '' check (char_length(about) <= 200),
  color text not null default '#2F4A3A' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  owner uuid not null references auth.users on delete cascade,
  invite_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_at timestamptz not null default now()
);

create table public.club_members (
  club_id uuid not null references public.clubs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

create index club_members_user on public.club_members (user_id);

-- The books a club has read and is reading. One at a time is current.
create table public.club_books (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs on delete cascade,
  book_id text not null references public.books on delete cascade,
  status text not null default 'current' check (status in ('current', 'done')),
  starts_on date not null default current_date,
  ends_on date,
  created_at timestamptz not null default now(),
  check (ends_on is null or ends_on >= starts_on)
);

create unique index club_books_one_current on public.club_books (club_id) where status = 'current';

-- What members said about the club's book, pinned to the page they were on.
-- The app keeps notes further on than the reader sealed until they get there.
create table public.club_notes (
  id uuid primary key default gen_random_uuid(),
  club_book_id uuid not null references public.club_books on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  page int not null default 0 check (page >= 0),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index club_notes_book on public.club_notes (club_book_id, page);

-- Membership checks. Security definer so the policies on club_members can
-- ask about club_members without the policy calling itself.
create function public.is_club_member(club uuid)
returns boolean
language sql
security definer set search_path = ''
stable
as $$
  select exists (
    select 1 from public.club_members
    where club_id = club and user_id = (select auth.uid())
  );
$$;

create function public.is_club_owner(club uuid)
returns boolean
language sql
security definer set search_path = ''
stable
as $$
  select exists (
    select 1 from public.club_members
    where club_id = club and user_id = (select auth.uid()) and role = 'owner'
  );
$$;

alter table public.clubs enable row level security;
alter table public.club_members enable row level security;
alter table public.club_books enable row level security;
alter table public.club_notes enable row level security;

create policy "Members see their clubs"
  on public.clubs for select to authenticated using ((select public.is_club_member(id)));

create policy "The owner edits the club"
  on public.clubs for update to authenticated
  using ((select public.is_club_owner(id))) with check ((select public.is_club_owner(id)));

create policy "The owner closes the club"
  on public.clubs for delete to authenticated using ((select public.is_club_owner(id)));

create policy "Members see each other"
  on public.club_members for select to authenticated using ((select public.is_club_member(club_id)));

-- A member leaves; the owner can let someone else go, but not themselves.
create policy "Members leave, the owner removes"
  on public.club_members for delete to authenticated
  using (
    (user_id = (select auth.uid()) and role <> 'owner')
    or (user_id <> (select auth.uid()) and (select public.is_club_owner(club_id)))
  );

create policy "Members see the club's books"
  on public.club_books for select to authenticated using ((select public.is_club_member(club_id)));

create policy "Members see the club's notes"
  on public.club_notes for select to authenticated
  using (exists (
    select 1 from public.club_books b
    where b.id = club_book_id and public.is_club_member(b.club_id)
  ));

create policy "Members write notes"
  on public.club_notes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.club_books b
      where b.id = club_book_id and public.is_club_member(b.club_id)
    )
  );

create policy "Readers remove their own notes"
  on public.club_notes for delete to authenticated using (user_id = (select auth.uid()));

-- Moves the club on to a new book; the one before it counts as read.
create function public.start_club_book(club uuid, book text, ends date)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  made uuid;
begin
  if not public.is_club_owner(club) then
    raise exception 'Only the owner picks the book' using errcode = '42501';
  end if;
  update public.club_books set status = 'done' where club_id = club and status = 'current';
  insert into public.club_books (club_id, book_id, ends_on)
  values (club, book, ends)
  returning id into made;
  return made;
end;
$$;

-- Founds a club around a book, with its founder as owner.
create function public.create_club(name text, about text, color text, book text, ends date)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  made uuid;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  insert into public.clubs (name, about, color, owner)
  values (trim(create_club.name), coalesce(trim(create_club.about), ''), create_club.color, me)
  returning id into made;
  insert into public.club_members (club_id, user_id, role) values (made, me, 'owner');
  insert into public.club_books (club_id, book_id, ends_on) values (made, book, ends);
  return made;
end;
$$;

-- What someone holding an invite code may see before joining.
create function public.club_preview(code text)
returns table (id uuid, name text, about text, color text, book_id text, members int, joined boolean)
language sql
security definer set search_path = ''
stable
as $$
  select
    c.id, c.name, c.about, c.color,
    (select b.book_id from public.club_books b where b.club_id = c.id and b.status = 'current'),
    (select count(*)::int from public.club_members m where m.club_id = c.id),
    exists (select 1 from public.club_members m where m.club_id = c.id and m.user_id = (select auth.uid()))
  from public.clubs c
  where c.invite_code = upper(trim(code));
$$;

-- Joins the club the code belongs to. A club holds up to 30 readers.
create function public.join_club(code text)
returns uuid
language plpgsql
security definer set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  found uuid;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select id into found from public.clubs where invite_code = upper(trim(code));
  if found is null then
    raise exception 'No club with this code' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.club_members where club_id = found and user_id = me) then
    return found;
  end if;
  if (select count(*) from public.club_members where club_id = found) >= 30 then
    raise exception 'The club is full' using errcode = 'P0001';
  end if;
  insert into public.club_members (club_id, user_id) values (found, me);
  return found;
end;
$$;

-- Functions are callable by everyone by default; these are for readers only.
revoke execute on function
  public.is_club_member(uuid), public.is_club_owner(uuid),
  public.start_club_book(uuid, text, date), public.create_club(text, text, text, text, date),
  public.club_preview(text), public.join_club(text)
from public, anon;

grant execute on function
  public.is_club_member(uuid), public.is_club_owner(uuid),
  public.start_club_book(uuid, text, date), public.create_club(text, text, text, text, date),
  public.club_preview(text), public.join_club(text)
to authenticated;
