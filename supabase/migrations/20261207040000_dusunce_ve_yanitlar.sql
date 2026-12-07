-- Group 4 of the hand-test notes, in one migration: a quote card's own
-- colour, a review marked as a spoiler, the "düşünce" post (words, a book
-- only if the reader picks one), and comments that can be liked and
-- answered one level deep, the answer telling the comment's writer.
-- To become supabase/migrations/20261207040000_dusunce_ve_yanitlar.sql.
--
-- Old app versions: they never send the new columns and skip post kinds
-- they do not know, so nothing changes for them; they show a reply as a
-- comment of its own at the end of the list. Safe to run twice.

-- ── 1. Posts ────────────────────────────────────────────────────────────────
-- The colour of a quote's card, when the reader picked one other than the
-- book's spine.
alter table public.posts add column if not exists color text;
alter table public.posts drop constraint if exists posts_color_hex;
alter table public.posts add constraint posts_color_hex
  check (color is null or color ~ '^#[0-9A-Fa-f]{6}$');

-- A review that gives the book away: sealed for readers who have not
-- finished it.
alter table public.posts add column if not exists spoiler boolean not null default false;

-- 'thought': a reader's words, about a book or not.
alter table public.posts drop constraint if exists posts_kind_check;
alter table public.posts add constraint posts_kind_check
  check (kind in ('quote', 'review', 'update', 'started', 'finished', 'shelf', 'planner', 'thought'));

-- As in the editing migration, with the two new columns.
grant update (body, page, rating, color, spoiler) on public.posts to authenticated;

-- ── 2. Answers to comments ──────────────────────────────────────────────────
alter table public.comments add column if not exists parent_id uuid references public.comments on delete cascade;
create index if not exists comments_parent on public.comments (parent_id) where parent_id is not null;

-- One level only: an answer is to a comment under the same post, never to
-- another answer.
drop policy if exists "Answers one level deep" on public.comments;
create policy "Answers one level deep"
  on public.comments as restrictive for insert to authenticated
  with check (
    parent_id is null
    or exists (
      select 1 from public.comments c
      where c.id = comments.parent_id and c.post_id = comments.post_id and c.parent_id is null
    )
  );

-- ── 3. Liking a comment ─────────────────────────────────────────────────────
create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

alter table public.comment_likes enable row level security;

drop policy if exists "Visible to signed-in readers" on public.comment_likes;
create policy "Visible to signed-in readers"
  on public.comment_likes for select to authenticated using (true);

drop policy if exists "Not across a block" on public.comment_likes;
create policy "Not across a block"
  on public.comment_likes as restrictive for select to authenticated
  using (not private.blocked_between(user_id));

drop policy if exists "Owner inserts" on public.comment_likes;
create policy "Owner inserts"
  on public.comment_likes for insert to authenticated
  with check (user_id = (select auth.uid()));

-- The comment's writer, found even when the comment is out of sight.
create or replace function private.blocked_with_comment_writer(comment uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.blocked_between((select c.user_id from public.comments c where c.id = comment));
$$;

drop policy if exists "Not on a comment across a block" on public.comment_likes;
create policy "Not on a comment across a block"
  on public.comment_likes as restrictive for insert to authenticated
  with check (not private.blocked_with_comment_writer(comment_id));

drop policy if exists "Owner deletes" on public.comment_likes;
create policy "Owner deletes"
  on public.comment_likes for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.comment_likes from anon;
revoke update on public.comment_likes from authenticated;
grant select, insert, delete on public.comment_likes to authenticated;

-- ── 4. Telling the comment's writer ─────────────────────────────────────────
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('invite', 'joined', 'postit', 'note', 'follow', 'reply'));

alter table public.push_outbox drop constraint if exists push_outbox_kind_check;
alter table public.push_outbox add constraint push_outbox_kind_check
  check (kind in ('invite', 'joined', 'chat', 'postit', 'note', 'room', 'reply'));

insert into private.phrases (key, language, template) values
  ('reply_title', 'tr', '%1$s yorumuna yanıt verdi'),
  ('reply_title', 'en', '%1$s replied to your comment')
on conflict (key, language) do update set template = excluded.template;

-- The answer's first words, under the "notes" switch for the push.
create or replace function private.push_reply() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is null then
    return new;
  end if;
  perform private.push(
    new.user_id,
    (select c.user_id from public.comments c where c.id = new.parent_id),
    'reply',
    private.phrase((select c.user_id from public.comments c where c.id = new.parent_id),
      'reply_title', private.reader_name(new.user_id)),
    new.body,
    '/post/' || new.post_id);
  return new;
end;
$$;

drop trigger if exists push_reply on public.comments;
create trigger push_reply
  after insert on public.comments
  for each row execute function private.push_reply();

-- The block check stays callable, as private.blocked_with_post_owner is:
-- the policies above run it as the reader.
revoke all on function private.push_reply() from public, anon, authenticated;
