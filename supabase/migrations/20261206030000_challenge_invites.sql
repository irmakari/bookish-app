-- Challenge invites: a member asks friends in by name, besides the code.
--
-- The new-challenge steps start with "Kiminle?": the maker ticks friends
-- (readers who follow each other), the challenge is made, and each ticked
-- friend gets an invite. The invitee sees it on their profile with who
-- asked and what the challenge counts, and joins or lets it go. Nobody is
-- put into a challenge without saying yes, and only friends can be asked.
--
-- Joining with the code still works; joining either way clears the invite.
-- Safe to run twice.

-- ── 1. Table ────────────────────────────────────────────────────────────────
create table if not exists public.challenge_invites (
  challenge_id uuid not null references public.challenges on delete cascade,
  invitee uuid not null references auth.users on delete cascade,
  inviter uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (challenge_id, invitee),
  check (invitee <> inviter)
);

create index if not exists challenge_invites_invitee on public.challenge_invites (invitee);

alter table public.challenge_invites enable row level security;

-- The invitee sees their invites; members see who has been asked.
drop policy if exists "Invitees and members see invites" on public.challenge_invites;
create policy "Invitees and members see invites"
  on public.challenge_invites for select to authenticated
  using (invitee = (select auth.uid()) or (select private.is_challenge_member(challenge_id)));

-- The invitee lets an invite go; whoever asked can take it back.
drop policy if exists "Invitees decline, inviters withdraw" on public.challenge_invites;
create policy "Invitees decline, inviters withdraw"
  on public.challenge_invites for delete to authenticated
  using (invitee = (select auth.uid()) or inviter = (select auth.uid()));

-- Invites are written only through invite_to_challenge().

-- ── 2. Joining clears the invite ────────────────────────────────────────────
create or replace function private.challenge_join_clears_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.challenge_invites where challenge_id = new.challenge_id and invitee = new.user_id;
  return new;
end;
$$;

drop trigger if exists challenge_join_clears_invite on public.challenge_members;
create trigger challenge_join_clears_invite
  after insert on public.challenge_members
  for each row execute function private.challenge_join_clears_invite();

-- ── 3. Asking friends in ────────────────────────────────────────────────────
-- A member asks friends into a challenge that has not ended. Readers who
-- are not the caller's friends, or are already in, are skipped. Returns
-- how many were asked.
create or replace function public.invite_to_challenge(challenge uuid, readers uuid[])
returns int
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  found public.challenges;
  asked int;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if not private.is_challenge_member(invite_to_challenge.challenge) then
    raise exception 'Not a member' using errcode = '42501';
  end if;
  select * into found from public.challenges c where c.id = invite_to_challenge.challenge;
  if found.ends_on < current_date then
    raise exception 'The challenge is over' using errcode = 'P0001';
  end if;
  if coalesce(array_length(readers, 1), 0) > 29 then
    raise exception 'Too many readers' using errcode = 'P0001';
  end if;

  insert into public.challenge_invites (challenge_id, invitee, inviter)
  select found.id, reader, me
  from (select distinct unnest(readers) as reader) r
  where private.is_friend(r.reader)
    and not exists (select 1 from public.challenge_members m where m.challenge_id = found.id and m.user_id = r.reader)
  on conflict do nothing;
  get diagnostics asked = row_count;
  return asked;
end;
$$;

-- ── 4. The invitee's side ───────────────────────────────────────────────────
-- The reader's open invites, with what they would join and who asked.
create or replace function public.my_challenge_invites()
returns table (
  challenge_id uuid, title text, kind text, target int, starts_on date, ends_on date, members int,
  inviter uuid, inviter_name text, inviter_handle text, inviter_avatar text
)
language sql stable security definer set search_path = '' as $$
  select
    c.id, c.title, c.kind, c.target, c.starts_on, c.ends_on,
    (select count(*)::int from public.challenge_members m where m.challenge_id = c.id),
    i.inviter, p.name, p.handle, p.avatar_path
  from public.challenge_invites i
  join public.challenges c on c.id = i.challenge_id
  left join public.profiles p on p.id = i.inviter
  where i.invitee = (select auth.uid()) and c.ends_on >= current_date
  order by i.created_at desc;
$$;

-- Says yes to an invite: joins, by the same rules as the code.
create or replace function public.accept_challenge_invite(challenge uuid)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  found public.challenges;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.challenge_invites i
    where i.challenge_id = accept_challenge_invite.challenge and i.invitee = me
  ) then
    raise exception 'No invite' using errcode = 'P0002';
  end if;
  select * into found from public.challenges c where c.id = accept_challenge_invite.challenge;
  if found.ends_on < current_date then
    raise exception 'The challenge is over' using errcode = 'P0001';
  end if;
  if (select count(*) from public.challenge_members m where m.challenge_id = found.id) >= 30 then
    raise exception 'The challenge is full' using errcode = 'P0001';
  end if;
  insert into public.challenge_members (challenge_id, user_id) values (found.id, me) on conflict do nothing;
  -- The trigger has cleared the invite; this covers someone already in.
  delete from public.challenge_invites i where i.challenge_id = found.id and i.invitee = me;
  return found.id;
end;
$$;

-- ── 5. Grants ───────────────────────────────────────────────────────────────
revoke all on function private.challenge_join_clears_invite() from public, anon, authenticated;

revoke all on function
  public.invite_to_challenge(uuid, uuid[]), public.my_challenge_invites(), public.accept_challenge_invite(uuid)
from public, anon;

grant execute on function
  public.invite_to_challenge(uuid, uuid[]), public.my_challenge_invites(), public.accept_challenge_invite(uuid)
to authenticated;

grant select, delete on public.challenge_invites to authenticated;
