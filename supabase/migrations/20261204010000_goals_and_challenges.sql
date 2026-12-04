-- Step 3: a monthly goal, and reading challenges a reader keeps alone or
-- shares with friends through an invite code.
--
-- A challenge counts one thing between two dates: books finished, pages
-- read, reading days, or books the reader picked themself (the catalogue
-- has no genres, so a "5 classics" challenge counts the books each reader
-- ticks). Members see each other's numbers only, through
-- challenge_progress(), never the books, days or pages behind them: since
-- M1 reading sessions are their owner's alone, and the shelf follows in M2.
--
-- Like clubs, nobody writes a challenge or its members directly: they are
-- made and joined through the functions below.

-- ── 1. Monthly goal ─────────────────────────────────────────────────────────
-- Books a month, next to the yearly goal. Empty means none is set.
alter table public.profiles add column monthly_goal int check (monthly_goal between 1 and 100);

-- ── 2. Tables ───────────────────────────────────────────────────────────────
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 60),
  kind text not null check (kind in ('books', 'pages', 'days', 'picked')),
  target int not null check (target between 1 and 100000),
  starts_on date not null,
  ends_on date not null,
  owner uuid not null references auth.users on delete cascade,
  invite_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  created_at timestamptz not null default now(),
  check (ends_on >= starts_on and ends_on - starts_on <= 366),
  -- A day count cannot be more than the days there are.
  check (kind <> 'days' or target <= ends_on - starts_on + 1)
);

create table public.challenge_members (
  challenge_id uuid not null references public.challenges on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (challenge_id, user_id)
);

create index challenge_members_user on public.challenge_members (user_id);

-- For a 'picked' challenge: the books each member said count. Each member
-- sees only their own; others see only how many of them were finished.
create table public.challenge_books (
  challenge_id uuid not null,
  user_id uuid not null,
  book_id text not null references public.books on delete cascade,
  added_at timestamptz not null default now(),
  primary key (challenge_id, user_id, book_id),
  foreign key (challenge_id, user_id) references public.challenge_members on delete cascade
);

-- ── 3. Membership check, outside the API ────────────────────────────────────
-- Security definer so the policies on challenge_members can ask about
-- challenge_members without the policy calling itself.
create function private.is_challenge_member(challenge uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.challenge_members m
    where m.challenge_id = challenge and m.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_challenge_member(uuid) from public, anon;
grant execute on function private.is_challenge_member(uuid) to authenticated;

-- ── 4. Row level security ───────────────────────────────────────────────────
alter table public.challenges enable row level security;
alter table public.challenge_members enable row level security;
alter table public.challenge_books enable row level security;

create policy "Members see their challenges"
  on public.challenges for select to authenticated
  using ((select private.is_challenge_member(id)));

create policy "The owner ends the challenge"
  on public.challenges for delete to authenticated
  using (owner = (select auth.uid()));

create policy "Members see who else is in"
  on public.challenge_members for select to authenticated
  using ((select private.is_challenge_member(challenge_id)));

-- A member leaves. The owner does not leave; they end the challenge.
create policy "Members leave"
  on public.challenge_members for delete to authenticated
  using (
    user_id = (select auth.uid())
    and not exists (select 1 from public.challenges c where c.id = challenge_id and c.owner = (select auth.uid()))
  );

create policy "Members see the books they picked"
  on public.challenge_books for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Members pick books for a picked challenge"
  on public.challenge_books for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select private.is_challenge_member(challenge_id))
    and exists (select 1 from public.challenges c where c.id = challenge_id and c.kind = 'picked')
  );

create policy "Members unpick their books"
  on public.challenge_books for delete to authenticated
  using (user_id = (select auth.uid()));

-- ── 5. Making, previewing and joining ───────────────────────────────────────
-- Starts a challenge with its maker as owner and first member.
create function public.create_challenge(title text, kind text, target int, starts date, ends date)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  made uuid;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  insert into public.challenges (title, kind, target, starts_on, ends_on, owner)
  values (trim(create_challenge.title), create_challenge.kind, create_challenge.target, starts, ends, me)
  returning id into made;
  insert into public.challenge_members (challenge_id, user_id) values (made, me);
  return made;
end;
$$;

-- What someone holding an invite code may see before joining.
create function public.challenge_preview(code text)
returns table (id uuid, title text, kind text, target int, starts_on date, ends_on date, members int, joined boolean)
language sql stable security definer set search_path = '' as $$
  select
    c.id, c.title, c.kind, c.target, c.starts_on, c.ends_on,
    (select count(*)::int from public.challenge_members m where m.challenge_id = c.id),
    exists (select 1 from public.challenge_members m where m.challenge_id = c.id and m.user_id = (select auth.uid()))
  from public.challenges c
  where c.invite_code = upper(trim(code)) and (select auth.uid()) is not null;
$$;

-- Joins the challenge the code belongs to, until it ends. Up to 30 readers.
create function public.join_challenge(code text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  found public.challenges;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select * into found from public.challenges where invite_code = upper(trim(code));
  if found.id is null then
    raise exception 'No challenge with this code' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.challenge_members where challenge_id = found.id and user_id = me) then
    return found.id;
  end if;
  if found.ends_on < current_date then
    raise exception 'The challenge is over' using errcode = 'P0001';
  end if;
  if (select count(*) from public.challenge_members where challenge_id = found.id) >= 30 then
    raise exception 'The challenge is full' using errcode = 'P0001';
  end if;
  insert into public.challenge_members (challenge_id, user_id) values (found.id, me);
  return found.id;
end;
$$;

-- ── 6. Progress: one number per member ──────────────────────────────────────
-- Only for members. Counts what happened between the challenge's dates:
--   books:  books finished (marked read with that finish day)
--   pages:  pages in reading sessions
--   days:   days with a reading session, the days that light the candle
--   picked: books the member ticked, finished between the dates
create function public.challenge_progress(challenge uuid)
returns table (user_id uuid, value int)
language sql stable security definer set search_path = '' as $$
  select m.user_id,
    case c.kind
      when 'books' then (
        select count(*)::int from public.user_books ub
        where ub.user_id = m.user_id and ub.status = 'read'
          and ub.finished_at between c.starts_on and c.ends_on)
      when 'pages' then (
        select coalesce(sum(s.pages), 0)::int from public.reading_sessions s
        where s.user_id = m.user_id and s.day between c.starts_on and c.ends_on)
      when 'days' then (
        select count(distinct s.day)::int from public.reading_sessions s
        where s.user_id = m.user_id and s.day between c.starts_on and c.ends_on)
      else (
        select count(*)::int from public.challenge_books cb
        join public.user_books ub on ub.user_id = cb.user_id and ub.book_id = cb.book_id
        where cb.challenge_id = c.id and cb.user_id = m.user_id and ub.status = 'read'
          and ub.finished_at between c.starts_on and c.ends_on)
    end
  from public.challenges c
  join public.challenge_members m on m.challenge_id = c.id
  where c.id = challenge and private.is_challenge_member(challenge);
$$;

-- Functions are callable by everyone by default; these are for readers only.
revoke execute on function
  public.create_challenge(text, text, int, date, date), public.challenge_preview(text),
  public.join_challenge(text), public.challenge_progress(uuid)
from public, anon;

grant execute on function
  public.create_challenge(text, text, int, date, date), public.challenge_preview(text),
  public.join_challenge(text), public.challenge_progress(uuid)
to authenticated;
