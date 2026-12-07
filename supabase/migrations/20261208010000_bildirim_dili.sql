-- The inbox follows the reader's language.
-- Safe to run twice.
--
-- Until now the inbox kept each text in the language the reader had when it
-- was written, so a reader who switched from English to Turkish still saw
-- their old notifications in English. Now, when a reader's language changes,
-- their notifications are written again in the new one.
--
-- How: every text the database writes into the inbox is a phrase with names
-- and titles filled in. A stored text is matched against that phrase in each
-- language; the filled-in parts are taken out and put into the phrase in the
-- new language. A text that matches no phrase (a challenge's title, the words
-- of a reply, a text cut short at 80 or 160 characters) stays as it is. The
-- same step runs once below for everyone, so rows already written in a
-- language the reader has since left are put right too.

-- The phrase keys each part of a notification can be, by kind.
create or replace function private.notification_phrases(kind text, part text)
returns text[]
language sql immutable set search_path = '' as $$
  select case kind || '.' || part
    when 'invite.title' then array['invite_title']
    when 'invite.body' then array['invite_body']
    when 'joined.body' then array['joined_body']
    when 'postit.title' then array['postit_title']
    when 'postit.body' then array['postit_body']
    when 'note.title' then array['note_title']
    when 'note.body' then array['note_body']
    when 'follow.title' then array['follow_title']
    when 'follow.body' then array['follow_mutual', 'follow_back']
    when 'reply.title' then array['reply_title']
    else array[]::text[]
  end;
$$;

-- A stored text in another language: the first of the phrases it was
-- written from, filled in again in the wanted language. The text itself
-- when it matches none of them.
create or replace function private.translated(stored text, phrase_keys text[], wanted text)
returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  source record;
  target text;
  pattern text;
  places int[];
  found text[];
  args text[];
  arg text;
  i int;
begin
  if stored is null then
    return stored;
  end if;
  for source in
    select ph.key, ph.template from private.phrases ph
    where ph.key = any (phrase_keys)
    order by array_position(phrase_keys, ph.key), ph.language = wanted desc
  loop
    -- The template as an anchored pattern: its own characters taken as they
    -- are, each %N$s a group.
    pattern := regexp_replace(source.template, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g');
    pattern := '^' || regexp_replace(pattern, '%[0-9]+\\\$s', '(.*)', 'g') || '$';
    found := regexp_match(stored, pattern);
    if found is null then
      continue;
    end if;
    select ph.template into target from private.phrases ph where ph.key = source.key and ph.language = wanted;
    if target is null then
      return stored;
    end if;
    -- Which argument each group is, in the order they appear.
    select coalesce(array_agg(m[1]::int order by o), '{}') into places
    from regexp_matches(source.template, '%([0-9]+)\$s', 'g') with ordinality as t(m, o);
    args := array_fill(null::text, array[coalesce((select max(x) from unnest(places) x), 0)]);
    for i in 1 .. coalesce(array_length(places, 1), 0) loop
      arg := found[i];
      -- "A book", said in the other language, is said again in this one.
      if exists (select 1 from private.phrases b where b.key = 'a_book' and b.template = arg) then
        select b.template into arg from private.phrases b where b.key = 'a_book' and b.language = wanted;
      end if;
      args[places[i]] := arg;
    end loop;
    return format(target, variadic args);
  end loop;
  return stored;
end;
$$;

-- A reader's notifications, in the language they read in now.
create or replace function private.translate_inbox(reader uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  wanted text := (select p.language from public.profiles p where p.id = reader);
begin
  if wanted is null then
    return;
  end if;
  update public.notifications n set
    title = private.translated(n.title, private.notification_phrases(n.kind, 'title'), wanted),
    body = private.translated(n.body, private.notification_phrases(n.kind, 'body'), wanted)
  where n.recipient = reader
    and (n.title is distinct from private.translated(n.title, private.notification_phrases(n.kind, 'title'), wanted)
      or n.body is distinct from private.translated(n.body, private.notification_phrases(n.kind, 'body'), wanted));
end;
$$;

create or replace function private.translate_inbox_on_language() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.translate_inbox(new.id);
  return new;
end;
$$;

drop trigger if exists translate_inbox on public.profiles;
create trigger translate_inbox
  after update of language on public.profiles
  for each row when (old.language is distinct from new.language)
  execute function private.translate_inbox_on_language();

revoke all on function
  private.notification_phrases(text, text), private.translated(text, text[], text),
  private.translate_inbox(uuid), private.translate_inbox_on_language()
from public, anon, authenticated;

-- Once, for rows written before this: each reader's inbox in their language.
select private.translate_inbox(p.id)
from public.profiles p
where exists (select 1 from public.notifications n where n.recipient = p.id);
