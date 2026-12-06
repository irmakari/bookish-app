-- The reader's language, for the texts the database writes: push
-- notifications and the notifications inbox.
-- TASLAK: bildirim kutusundan sonra supabase/migrations/20261206080000_dil.sql
-- olarak taşınır. Push'u kullanıcı çalıştırır. Mevcut veriye dokunmaz: herkes
-- 'tr' ile başlar, uygulama açılınca okurun seçtiği dil yazılır.
--
-- How it works: profiles.language ('tr' or 'en') is written by the app
-- (profileStore sends it once the column is there, and again whenever the
-- reader changes language). Every text the database writes for a reader is
-- looked up in private.phrases in the recipient's language, with the names
-- and titles filled in. The Turkish phrases are the texts the triggers wrote
-- until now, word for word.
--
-- The inbox keeps the text as written, in the language the reader had then;
-- rows written before a change of language stay as they were.
--
-- Replaces, with only their texts changed: private.push_challenge_invite,
-- private.push_challenge_joined, private.push_postit,
-- private.push_shared_note (push migration), public.enter_room (reading room
-- migration) and private.notify_follow (inbox migration). The club chat
-- push is the sender's name and message, and needs no language. Safe to run
-- twice.

-- ── 1. The column ───────────────────────────────────────────────────────────
-- Read and written through the profile's existing policies: everyone signed
-- in sees it (as with the name), only its owner changes it.
alter table public.profiles add column if not exists language text not null default 'tr';

alter table public.profiles drop constraint if exists profiles_language_known;
alter table public.profiles add constraint profiles_language_known check (language in ('tr', 'en'));

-- ── 2. The phrases ──────────────────────────────────────────────────────────
-- %1$s, %2$s are filled in by format(), in the order given.
create table if not exists private.phrases (
  key text not null,
  language text not null check (language in ('tr', 'en')),
  template text not null,
  primary key (key, language)
);

revoke all on private.phrases from public, anon, authenticated;

insert into private.phrases (key, language, template) values
  ('invite_title', 'tr', '%1$s seni meydan okumaya çağırdı'),
  ('invite_title', 'en', '%1$s invited you to a challenge'),
  ('invite_body', 'tr', '“%1$s”. Katılmak için profiline bak.'),
  ('invite_body', 'en', '“%1$s”. Open your profile to join.'),
  ('joined_body', 'tr', '%1$s meydan okumana katıldı.'),
  ('joined_body', 'en', '%1$s joined your challenge.'),
  ('postit_title', 'tr', '%1$s sana bir post-it bıraktı'),
  ('postit_title', 'en', '%1$s left you a post-it'),
  ('postit_body', 'tr', '“%1$s” kitabında'),
  ('postit_body', 'en', 'In “%1$s”'),
  ('note_title', 'tr', '%1$s bir not bıraktı'),
  ('note_title', 'en', '%1$s left a note'),
  ('note_body', 'tr', '“%1$s”, %2$s. sayfaya gelince açılır.'),
  ('note_body', 'en', '“%1$s”: it opens when you reach page %2$s.'),
  ('room_body', 'tr', '%1$s okuma odasında. Gel, yanına otur.'),
  ('room_body', 'en', '%1$s is in the reading room. Come and sit with them.'),
  ('follow_title', 'tr', '%1$s seni takip etmeye başladı'),
  ('follow_title', 'en', '%1$s started following you'),
  ('follow_mutual', 'tr', 'Artık arkadaşsınız.'),
  ('follow_mutual', 'en', 'You’re friends now.'),
  ('follow_back', 'tr', 'Sen de takip edersen arkadaş olursunuz.'),
  ('follow_back', 'en', 'Follow them back and you’ll be friends.'),
  ('a_book', 'tr', 'Bir kitap'),
  ('a_book', 'en', 'A book')
on conflict (key, language) do update set template = excluded.template;

-- A phrase in the reader's language, filled in. Turkish when the reader or
-- the phrase is missing in theirs.
create or replace function private.phrase(reader uuid, phrase_key text, variadic args text[])
returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  wanted text := coalesce((select p.language from public.profiles p where p.id = reader), 'tr');
  template text;
begin
  select ph.template into template
  from private.phrases ph
  where ph.key = phrase_key and ph.language in (wanted, 'tr')
  order by ph.language = wanted desc
  limit 1;
  return format(template, variadic args);
end;
$$;

-- With nothing to fill in.
create or replace function private.phrase(reader uuid, phrase_key text)
returns text
language sql stable security definer set search_path = '' as $$
  select private.phrase(reader, phrase_key, variadic array[]::text[]);
$$;

-- ── 3. The texts, in the recipient's language ───────────────────────────────
-- A friend asks the reader into a challenge.
create or replace function private.push_challenge_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  select * into c from public.challenges where id = new.challenge_id;
  perform private.push(
    new.inviter, new.invitee, 'invite',
    private.phrase(new.invitee, 'invite_title', private.reader_name(new.inviter)),
    private.phrase(new.invitee, 'invite_body', c.title),
    '/profile');
  return new;
end;
$$;

-- Someone joins a challenge the reader made.
create or replace function private.push_challenge_joined() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  c public.challenges;
begin
  select * into c from public.challenges where id = new.challenge_id;
  if c.owner = new.user_id then
    return new;
  end if;
  perform private.push(
    new.user_id, c.owner, 'joined',
    c.title,
    private.phrase(c.owner, 'joined_body', private.reader_name(new.user_id)),
    '/challenge/' || c.id);
  return new;
end;
$$;

-- A post-it left for the reader. Its words stay in the app.
create or replace function private.push_postit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.push(
    new.from_user, new.to_user, 'postit',
    private.phrase(new.to_user, 'postit_title', private.reader_name(new.from_user)),
    private.phrase(new.to_user, 'postit_body',
      coalesce((select title from public.books where id = new.book_id), private.phrase(new.to_user, 'a_book'))),
    '/book/' || new.book_id);
  return new;
end;
$$;

-- A note shared on a book, to friends who have the book on their shelf.
-- Only the page is said: the note itself opens when they reach it. Old
-- notes shared all at once from the legacy question send nothing.
create or replace function private.push_shared_note() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  friend uuid;
  title text;
begin
  if not new.shared or (tg_op = 'UPDATE' and (old.shared or old.legacy)) then
    return new;
  end if;
  select b.title into title from public.books b where b.id = new.book_id;
  for friend in
    select ub.user_id from public.user_books ub
    where ub.book_id = new.book_id and ub.user_id <> new.user_id
      and exists (select 1 from public.follows a where a.follower = new.user_id and a.followee = ub.user_id)
      and exists (select 1 from public.follows b where b.follower = ub.user_id and b.followee = new.user_id)
  loop
    perform private.push(
      new.user_id, friend, 'note',
      private.phrase(friend, 'note_title', private.reader_name(new.user_id)),
      private.phrase(friend, 'note_body', coalesce(title, private.phrase(friend, 'a_book')), new.page::text),
      '/book/' || new.book_id,
      'note:' || new.user_id || ':' || new.book_id);
  end loop;
  return new;
end;
$$;

-- A new follower, in the inbox only.
create or replace function private.notify_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(
    new.follower, new.followee, 'follow',
    private.phrase(new.followee, 'follow_title', private.reader_name(new.follower)),
    case
      when exists (select 1 from public.follows f where f.follower = new.followee and f.followee = new.follower)
        then private.phrase(new.followee, 'follow_mutual')
      else private.phrase(new.followee, 'follow_back')
    end,
    '/friend/' || new.follower);
  return new;
end;
$$;

-- As in the reading room migration; only the push's text changed.
create or replace function public.enter_room(club uuid, seat text, book text, day date)
returns public.room_sessions
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := (select auth.uid());
  mine public.room_sessions;
  was_empty boolean;
  member uuid;
  club_name text;
begin
  if me is null or not public.is_club_member(club) then
    raise exception 'Not a member' using errcode = '42501';
  end if;
  perform private.close_forgotten(club);
  for mine in select * from public.room_sessions where user_id = me and ended_at is null loop
    perform private.end_room_session(mine.id, now());
  end loop;
  was_empty := not exists (select 1 from public.room_sessions r where r.club_id = club and r.ended_at is null);
  insert into public.room_sessions (club_id, user_id, seat, book_id, day)
  values (club, me, seat, (select b.id from public.books b where b.id = book), coalesce(day, current_date))
  returning * into mine;

  -- The first one in: the others hear the room has someone in it.
  if was_empty then
    select c.name into club_name from public.clubs c where c.id = club;
    for member in select m.user_id from public.club_members m where m.club_id = club and m.user_id <> me loop
      perform private.push(
        me, member, 'room',
        club_name,
        private.phrase(member, 'room_body', private.reader_name(me)),
        '/club/' || club || '/room',
        'room:' || club);
    end loop;
  end if;
  return mine;
end;
$$;

-- ── 4. Grants ───────────────────────────────────────────────────────────────
revoke all on function
  private.phrase(uuid, text, text[]), private.phrase(uuid, text),
  private.push_challenge_invite(), private.push_challenge_joined(), private.push_postit(),
  private.push_shared_note(), private.notify_follow()
from public, anon, authenticated;
