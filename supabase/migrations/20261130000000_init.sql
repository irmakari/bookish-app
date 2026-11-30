-- Bookish: the first schema.
--
-- Everyone signed in can read shelves, notes, quotes and posts (the app is
-- social: friends visit each other's shelves). Everyone can only change
-- their own rows. Page-locked notes are hidden by the app until the reader
-- reaches the page; they are not secret.

-- Profiles --------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 40),
  handle text unique check (handle ~ '^[a-z0-9._]{3,20}$'),
  bio text not null default '' check (char_length(bio) <= 160),
  city text not null default '' check (char_length(city) <= 40),
  goal int not null default 24 check (goal between 1 and 365),
  avatar_path text,
  notify_notes boolean not null default true,
  notify_friends boolean not null default true,
  notify_reminders boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are visible to signed-in readers"
  on public.profiles for select to authenticated using (true);

create policy "Readers edit their own profile"
  on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- A profile is made with every new account, from what was given at sign-up.
-- A handle already taken is left empty, to be picked later.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  wanted text := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
begin
  insert into public.profiles (id, name, handle)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 40),
    case
      when wanted ~ '^[a-z0-9._]{3,20}$'
        and not exists (select 1 from public.profiles where handle = wanted)
      then wanted
    end
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Asked while a handle is typed at sign-up, before there is an account.
create function public.username_available(name text)
returns boolean
language sql
security definer set search_path = ''
stable
as $$
  select not exists (select 1 from public.profiles where handle = lower(name));
$$;

grant execute on function public.username_available(text) to anon, authenticated;

-- The catalogue -----------------------------------------------------------

-- Shared by everyone. Books from the book APIs and books readers add by hand
-- both live here; a hand-added book records who added it.
create table public.books (
  id text primary key,
  title text not null check (char_length(title) between 1 and 200),
  author text not null default '' check (char_length(author) <= 120),
  pages int not null check (pages between 1 and 10000),
  format text not null default 'standard' check (format in ('pocket', 'standard', 'tall')),
  spine text not null default '#7A6A4F',
  ink text not null default '#F4EDE2',
  spine_style text not null default 'plain' check (spine_style in ('plain', 'banded', 'classic')),
  year int,
  publisher text not null default '',
  isbn text,
  cover_path text,
  moods text[] not null default '{}',
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create index books_isbn on public.books (isbn);

alter table public.books enable row level security;

create policy "The catalogue is visible to signed-in readers"
  on public.books for select to authenticated using (true);

create policy "Readers add books"
  on public.books for insert to authenticated
  with check (created_by = (select auth.uid()));

create policy "Readers fix books they added"
  on public.books for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));

-- A reader's shelf --------------------------------------------------------

create table public.user_books (
  user_id uuid not null references auth.users on delete cascade,
  book_id text not null references public.books on delete cascade,
  status text not null check (status in ('reading', 'tbr', 'read', 'dnf')),
  page int not null default 0 check (page >= 0),
  rating int check (rating between 1 and 5),
  paper text not null default 'cream' check (paper in ('cream', 'lined', 'grid', 'kraft')),
  added_at date not null default current_date,
  started_at date,
  finished_at date,
  touched_at date,
  primary key (user_id, book_id)
);

create index user_books_book on public.user_books (book_id);

-- How a reader has arranged their shelf: books, stacks and decorations, in order.
create table public.shelf_layouts (
  user_id uuid primary key references auth.users on delete cascade,
  entries jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  book_id text not null references public.books on delete cascade,
  page int not null default 0 check (page >= 0),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index notes_book_page on public.notes (book_id, page);

create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  book_id text not null references public.books on delete cascade,
  page int not null default 0 check (page >= 0),
  body text not null check (char_length(body) between 1 and 600),
  photo_path text,
  created_at timestamptz not null default now()
);

-- What else is stuck into a book's journal, and where everything sits.
create table public.journal_stickers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  book_id text not null references public.books on delete cascade,
  kind text not null check (kind in ('star', 'heart', 'cried', 'coffee', 'tape', 'favourite', 'smile', 'leaf')),
  created_at timestamptz not null default now()
);

create table public.journal_photos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  book_id text not null references public.books on delete cascade,
  path text not null,
  caption text,
  created_at timestamptz not null default now()
);

create table public.journal_placements (
  user_id uuid not null references auth.users on delete cascade,
  item_id text not null,
  book_id text not null references public.books on delete cascade,
  page int not null default 0 check (page >= 0),
  x real not null,
  y real not null,
  rot real not null default 0,
  scale real not null default 1,
  primary key (user_id, item_id)
);

create table public.reading_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  book_id text not null references public.books on delete cascade,
  day date not null default current_date,
  pages int not null default 0 check (pages >= 0),
  minutes int not null default 0 check (minutes >= 0),
  created_at timestamptz not null default now()
);

create index reading_sessions_user_day on public.reading_sessions (user_id, day);

-- The same rules for every table a reader owns: anyone signed in may read
-- it, only its owner may write it.
do $$
declare
  t text;
begin
  foreach t in array array[
    'user_books', 'shelf_layouts', 'notes', 'quotes', 'journal_stickers',
    'journal_photos', 'journal_placements', 'reading_sessions'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Visible to signed-in readers" on public.%I for select to authenticated using (true)', t);
    execute format(
      'create policy "Owner inserts" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Owner updates" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Owner deletes" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

-- People ------------------------------------------------------------------

create table public.follows (
  follower uuid not null references auth.users on delete cascade,
  followee uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower, followee),
  check (follower <> followee)
);

create index follows_followee on public.follows (followee);

alter table public.follows enable row level security;

create policy "Follows are visible to signed-in readers"
  on public.follows for select to authenticated using (true);

create policy "Readers follow"
  on public.follows for insert to authenticated with check (follower = (select auth.uid()));

create policy "Readers unfollow"
  on public.follows for delete to authenticated using (follower = (select auth.uid()));

-- Post-its left on a friend's book. Only the two of them see it.
create table public.postits (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users on delete cascade,
  to_user uuid not null references auth.users on delete cascade,
  book_id text not null references public.books on delete cascade,
  body text not null check (char_length(body) between 1 and 120),
  color text not null default '#F7DC7C',
  created_at timestamptz not null default now(),
  check (from_user <> to_user)
);

alter table public.postits enable row level security;

create policy "Post-its are seen by who left and who got them"
  on public.postits for select to authenticated
  using ((select auth.uid()) in (from_user, to_user));

create policy "Readers leave post-its"
  on public.postits for insert to authenticated with check (from_user = (select auth.uid()));

create policy "Either side can remove a post-it"
  on public.postits for delete to authenticated
  using ((select auth.uid()) in (from_user, to_user));

-- The feed ----------------------------------------------------------------

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('quote', 'review', 'update', 'started', 'finished', 'shelf')),
  book_id text references public.books on delete cascade,
  page int check (page >= 0),
  rating int check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 1500),
  created_at timestamptz not null default now()
);

create index posts_user_created on public.posts (user_id, created_at desc);

create table public.post_likes (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create index comments_post on public.comments (post_id, created_at);

-- Hidden from one reader's own feed only.
create table public.hidden_posts (
  user_id uuid not null references auth.users on delete cascade,
  post_id uuid not null references public.posts on delete cascade,
  primary key (user_id, post_id)
);

do $$
declare
  t text;
begin
  foreach t in array array['posts', 'post_likes', 'comments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "Visible to signed-in readers" on public.%I for select to authenticated using (true)', t);
    execute format(
      'create policy "Owner inserts" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t);
    execute format(
      'create policy "Owner deletes" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t);
  end loop;
end;
$$;

alter table public.hidden_posts enable row level security;

create policy "Readers see what they hid"
  on public.hidden_posts for select to authenticated using (user_id = (select auth.uid()));

create policy "Readers hide posts"
  on public.hidden_posts for insert to authenticated with check (user_id = (select auth.uid()));

create policy "Readers unhide posts"
  on public.hidden_posts for delete to authenticated using (user_id = (select auth.uid()));

-- Files -------------------------------------------------------------------

-- Covers and avatars are public pictures; journal photos are not. Every file
-- lives under a folder named after its owner's id.
insert into storage.buckets (id, name, public)
values ('covers', 'covers', true), ('avatars', 'avatars', true), ('journal', 'journal', false)
on conflict (id) do nothing;

create policy "Readers upload into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('covers', 'avatars', 'journal')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Readers replace their own files"
  on storage.objects for update to authenticated
  using (
    bucket_id in ('covers', 'avatars', 'journal')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Readers remove their own files"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('covers', 'avatars', 'journal')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Journal photos are visible to signed-in readers"
  on storage.objects for select to authenticated
  using (bucket_id = 'journal');

-- Leaving -----------------------------------------------------------------

-- Deletes the signed-in account; everything above goes with it.
create function public.delete_account()
returns void
language sql
security definer set search_path = ''
as $$
  delete from auth.users where id = (select auth.uid());
$$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
