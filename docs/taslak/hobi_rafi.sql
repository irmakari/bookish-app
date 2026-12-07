-- Hobi rafı. To become supabase/migrations/20261208020000_hobi_rafi.sql.
--
-- Puzzle books (sudoku, crossword, Murdle…) kept on a shelf of their own,
-- with how many puzzles were solved each day. Plan: docs/hobi-rafi.md.
--
-- Whether a book is a puzzle book is the reader's own say, on their shelf
-- entry, not on the shared catalogue book: the same book may be a puzzle
-- book for one reader and not another, and only a book's adder may change
-- it. On a puzzle book `page` counts puzzles solved, out of `puzzles`.
--
-- Puzzle books never count as reading: challenge_progress() leaves them out
-- here, the app leaves them out of goals, stats and the feed.
--
-- Old app versions don't read the new columns and see a puzzle book as an
-- ordinary book until they update. Idempotent.

-- ── 1. A shelf entry may be a puzzle book ───────────────────────────────────
alter table public.user_books add column if not exists hobby boolean not null default false;
alter table public.user_books add column if not exists puzzle_kind text;
alter table public.user_books add column if not exists puzzles int;

alter table public.user_books drop constraint if exists user_books_puzzle_kind_valid;
alter table public.user_books add constraint user_books_puzzle_kind_valid
  check (puzzle_kind is null or puzzle_kind in ('sudoku', 'crossword', 'wordsearch', 'logic', 'kakuro', 'other'));

alter table public.user_books drop constraint if exists user_books_puzzles_range;
alter table public.user_books add constraint user_books_puzzles_range
  check (puzzles is null or puzzles between 1 and 5000);

-- No more puzzles solved than the book has.
alter table public.user_books drop constraint if exists user_books_puzzles_solved;
alter table public.user_books add constraint user_books_puzzles_solved
  check (not hobby or puzzles is null or page <= puzzles);

-- ── 2. Puzzles solved on a day ──────────────────────────────────────────────
-- One row per book and day, written over as the reader taps +1 or −1. Kept
-- apart from reading_sessions so reading streaks, the calendar and page
-- counts never see puzzles. Goes with the shelf entry: a book taken off the
-- shelf takes its days with it.
create table if not exists public.puzzle_days (
  user_id uuid not null,
  book_id text not null,
  day date not null,
  solved int not null default 0 check (solved between 0 and 500),
  primary key (user_id, book_id, day),
  foreign key (user_id, book_id) references public.user_books (user_id, book_id) on delete cascade
);

create index if not exists puzzle_days_user_day on public.puzzle_days (user_id, day);

-- The reader's own for now. Shown to friends only once sharing is planned.
alter table public.puzzle_days enable row level security;

drop policy if exists "Owner reads" on public.puzzle_days;
create policy "Owner reads" on public.puzzle_days for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Owner inserts" on public.puzzle_days;
create policy "Owner inserts" on public.puzzle_days for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "Owner updates" on public.puzzle_days;
create policy "Owner updates" on public.puzzle_days for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "Owner deletes" on public.puzzle_days;
create policy "Owner deletes" on public.puzzle_days for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.puzzle_days from anon;
grant select, insert, update, delete on public.puzzle_days to authenticated;

-- ── 3. Challenges count reading only ────────────────────────────────────────
-- As in 20261207000000_davet_onizleme.sql, but puzzle books are left out of
-- "books read" and of the books picked for a challenge.
create or replace function public.challenge_progress(challenge uuid)
returns table (user_id uuid, value int)
language sql stable security definer set search_path = '' as $$
  select m.user_id,
    case c.kind
      when 'books' then (
        select count(*)::int from public.user_books ub
        where ub.user_id = m.user_id and ub.status = 'read' and not ub.hobby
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
        where cb.challenge_id = c.id and cb.user_id = m.user_id and ub.status = 'read' and not ub.hobby
          and ub.finished_at between c.starts_on and c.ends_on)
    end
  from public.challenges c
  join public.challenge_members m on m.challenge_id = c.id
  where c.id = challenge
    and (private.is_challenge_member(challenge) or private.is_challenge_invitee(challenge));
$$;
