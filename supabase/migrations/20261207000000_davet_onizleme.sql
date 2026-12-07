-- Invite preview. To become supabase/migrations/20261207000000_invite_preview.sql.
--
-- A reader asked into a challenge sees, before saying yes, who is in it and
-- how far each has got: the same one number per member that members see
-- (challenge_progress), and nothing behind it. Since an invitee can join
-- with one tap and then see the same, the preview shows them nothing new;
-- it only lets them look before deciding.
--
-- Only open invites count: an invite goes when it is accepted (the join
-- clears it) or declined, and with it the preview. Idempotent.

-- ── 1. Whether the caller has an open invite to a challenge ─────────────────
create or replace function private.is_challenge_invitee(challenge uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.challenge_invites i
    where i.challenge_id = challenge and i.invitee = (select auth.uid())
  );
$$;

revoke all on function private.is_challenge_invitee(uuid) from public, anon;
grant execute on function private.is_challenge_invitee(uuid) to authenticated;

-- ── 2. Progress: members, and now invitees ──────────────────────────────────
-- Unchanged but for the last line.
create or replace function public.challenge_progress(challenge uuid)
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
  where c.id = challenge
    and (private.is_challenge_member(challenge) or private.is_challenge_invitee(challenge));
$$;
