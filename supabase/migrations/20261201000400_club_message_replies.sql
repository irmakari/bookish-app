-- A chat message can answer an earlier one in the same club. If the earlier
-- message is taken back, the answer stays and simply loses its quote.
alter table public.club_messages
  add column reply_to uuid references public.club_messages (id) on delete set null;
