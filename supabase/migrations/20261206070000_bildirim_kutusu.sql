-- The notifications inbox: what friends did, listed in the app behind the
-- bell on the profile, whether or not a push reached the phone.
--
-- Everything that sends a push (private.push, see the push and reading
-- room migrations) also writes here, apart from the club chat, which has
-- its own unread count, and the reading room, whose news is stale by the
-- time it is read. The push switches and phones do not matter here; blocks
-- do, and a block also hides what was already written. A new follower is
-- written here only: there is no push for it.
--
-- Readers see and mark their own rows; only the database writes them.
-- Rows older than ninety days are cleared as new ones arrive. Safe to run
-- twice.

-- ── 1. The inbox ────────────────────────────────────────────────────────────
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  recipient uuid not null references auth.users on delete cascade,
  actor uuid references auth.users on delete cascade,
  kind text not null check (kind in ('invite', 'joined', 'postit', 'note', 'follow')),
  title text not null,
  body text not null,
  -- Where a tap opens the app.
  path text,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists notifications_recipient on public.notifications (recipient, id desc);

alter table public.notifications enable row level security;

drop policy if exists "Readers see their notifications" on public.notifications;
create policy "Readers see their notifications"
  on public.notifications for select to authenticated
  using (
    recipient = (select auth.uid())
    and not exists (
      select 1 from public.blocks b
      where (b.blocker = notifications.recipient and b.blocked = notifications.actor)
         or (b.blocker = notifications.actor and b.blocked = notifications.recipient)
    )
  );

-- Written only by the database; read through the policy above.
revoke insert, update, delete on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

-- ── 2. Writing to it ────────────────────────────────────────────────────────
create or replace function private.notify(
  sender uuid, recipient uuid, kind text, title text, body text, path text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if recipient is null or recipient = sender then
    return;
  end if;
  if exists (
    select 1 from public.blocks b
    where (b.blocker = sender and b.blocked = recipient) or (b.blocker = recipient and b.blocked = sender)
  ) then
    return;
  end if;
  -- The same news twice in a row is said once: notes shared one after
  -- another on a book, a follow undone and done again.
  if exists (
    select 1 from public.notifications n
    where n.recipient = notify.recipient and n.actor is not distinct from notify.sender
      and n.kind = notify.kind and n.path is not distinct from notify.path
      and n.created_at > now() - case when notify.kind = 'follow' then interval '1 day' else interval '3 minutes' end
  ) then
    return;
  end if;
  delete from public.notifications n
  where n.recipient = notify.recipient and n.created_at < now() - interval '90 days';
  insert into public.notifications (recipient, actor, kind, title, body, path)
  values (recipient, sender, kind, left(title, 80), left(body, 160), path);
end;
$$;

-- As in the reading room migration, now writing to the inbox first.
create or replace function private.push(
  sender uuid, recipient uuid, kind text, title text, body text, path text, thread text default null
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  wanted boolean;
begin
  if recipient is null or recipient = sender then
    return;
  end if;
  if kind not in ('chat', 'room') then
    perform private.notify(sender, recipient, kind, title, body, path);
  end if;
  select case
           when kind in ('invite', 'joined') then p.notify_friends
           when kind in ('chat', 'room') then p.notify_chat
           else p.notify_notes
         end
    into wanted
  from public.profiles p where p.id = recipient;
  if not coalesce(wanted, false) then
    return;
  end if;
  if not exists (select 1 from public.push_tokens t where t.user_id = recipient) then
    return;
  end if;
  if exists (
    select 1 from public.blocks b
    where (b.blocker = sender and b.blocked = recipient) or (b.blocker = recipient and b.blocked = sender)
  ) then
    return;
  end if;
  -- A busy chat: one notification per thread every three minutes.
  if thread is not null and exists (
    select 1 from public.push_outbox o
    where o.recipient = push.recipient and o.thread = push.thread and o.created_at > now() - interval '3 minutes'
  ) then
    return;
  end if;
  insert into public.push_outbox (recipient, kind, title, body, path, thread)
  values (recipient, kind, left(title, 80), left(body, 160), path, thread);
end;
$$;

-- ── 3. A new follower ───────────────────────────────────────────────────────
create or replace function private.notify_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(
    new.follower, new.followee, 'follow',
    private.reader_name(new.follower) || ' seni takip etmeye başladı',
    case
      when exists (select 1 from public.follows f where f.follower = new.followee and f.followee = new.follower)
        then 'Artık arkadaşsınız.'
      else 'Sen de takip edersen arkadaş olursunuz.'
    end,
    '/friend/' || new.follower);
  return new;
end;
$$;

drop trigger if exists notify_follow on public.follows;
create trigger notify_follow
  after insert on public.follows
  for each row execute function private.notify_follow();

-- ── 4. Reading them ─────────────────────────────────────────────────────────
-- Marks everything the reader has as read.
create or replace function public.read_notifications() returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where recipient = (select auth.uid()) and read_at is null;
$$;

-- ── 5. Grants ───────────────────────────────────────────────────────────────
revoke all on function
  private.notify(uuid, uuid, text, text, text, text), private.notify_follow(),
  private.push(uuid, uuid, text, text, text, text, text)
from public, anon, authenticated;

revoke all on function public.read_notifications() from public, anon;
grant execute on function public.read_notifications() to authenticated;
