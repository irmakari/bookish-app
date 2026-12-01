-- The club's group chat. Each message remembers the page its writer was on
-- in the club's book, so the app can blur a message from someone further on
-- until the reader chooses to see it.
create table public.club_messages (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  club_book_id uuid references public.club_books on delete set null,
  page int not null default 0 check (page >= 0),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index club_messages_club on public.club_messages (club_id, created_at desc);

alter table public.club_messages enable row level security;

create policy "Members read the chat"
  on public.club_messages for select to authenticated
  using ((select public.is_club_member(club_id)));

create policy "Members write in the chat"
  on public.club_messages for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_club_member(club_id))
    and (
      club_book_id is null
      or exists (select 1 from public.club_books b where b.id = club_book_id and b.club_id = club_messages.club_id)
    )
  );

create policy "Readers take back their own messages"
  on public.club_messages for delete to authenticated using (user_id = (select auth.uid()));

-- New messages reach the members who have the chat open.
alter publication supabase_realtime add table public.club_messages;
