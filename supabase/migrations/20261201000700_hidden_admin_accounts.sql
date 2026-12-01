-- Admin accounts are not readers: they open straight onto the admin screen
-- and never show up for anyone else, in people search, suggestions, follow
-- lists or anywhere else a profile is read. An admin still sees their own
-- profile, and the admin_* functions still list them.
--
-- Signing in by username is unaffected: the sign-in function reads profiles
-- with the service role, which row level security does not apply to.

-- Whether an account is in public.admins. Security definer, since nobody
-- can read that table; only says yes or no about one account.
create function public.is_admin_account(account uuid)
returns boolean
language sql
security definer set search_path = ''
stable
as $$
  select exists (select 1 from public.admins where user_id = account);
$$;

revoke execute on function public.is_admin_account(uuid) from public, anon;
grant execute on function public.is_admin_account(uuid) to authenticated;

alter policy "Profiles are visible to signed-in readers"
  on public.profiles
  using (id = (select auth.uid()) or not public.is_admin_account(id));
