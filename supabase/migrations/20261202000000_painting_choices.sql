-- The painting a reader picked for each month, kept with the account so it
-- is the same on every device and on the widget. Keys are "YYYY-M" (month
-- from 0), values a special painting's id or "own" for the month's own.
-- Readers already update their own profile row; nothing else changes.

alter table public.profiles
  add column paintings jsonb not null default '{}'::jsonb;
