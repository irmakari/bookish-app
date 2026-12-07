-- Editing posts and comments; the writer of a post tidying the comments under
-- it. To become supabase/migrations/20261207010000_gonderi_duzenleme.sql.
--
-- A reader corrects their own post (its words, page and stars, never its
-- kind, book or writer) and their own comment (its words). The server stamps
-- edited_at whenever those change, so the "düzenlendi" mark can be neither
-- faked nor left off.
--
-- The writer of a post may also remove anyone's comment under it: the post is
-- theirs to keep free of spoilers and rudeness without waiting on a report.
-- The comment's writer can still delete it themselves, as before.
--
-- Old app versions never update posts or comments, so this changes nothing
-- for them. Idempotent.

alter table public.posts add column if not exists edited_at timestamptz;
alter table public.comments add column if not exists edited_at timestamptz;

-- Only these columns can be changed by a reader; edited_at is the server's.
revoke update on public.posts from anon, authenticated;
grant update (body, page, rating) on public.posts to authenticated;
revoke update on public.comments from anon, authenticated;
grant update (body) on public.comments to authenticated;

drop policy if exists "Owner edits" on public.posts;
create policy "Owner edits"
  on public.posts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "Owner edits" on public.comments;
create policy "Owner edits"
  on public.comments for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Stamps the time of a real change; an update that changes nothing keeps the
-- old stamp (or none).
create or replace function private.stamp_edit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if to_jsonb(new) - 'edited_at' is distinct from to_jsonb(old) - 'edited_at' then
    new.edited_at := now();
  else
    new.edited_at := old.edited_at;
  end if;
  return new;
end;
$$;

drop trigger if exists stamp_edit on public.posts;
create trigger stamp_edit before update on public.posts
  for each row execute function private.stamp_edit();

drop trigger if exists stamp_edit on public.comments;
create trigger stamp_edit before update on public.comments
  for each row execute function private.stamp_edit();

drop policy if exists "Post writer removes comments" on public.comments;
create policy "Post writer removes comments"
  on public.comments for delete to authenticated
  using (exists (select 1 from public.posts p where p.id = post_id and p.user_id = (select auth.uid())));
