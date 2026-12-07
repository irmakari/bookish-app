-- The inbox follows the reader's language (20261208010000_bildirim_dili.sql).
--
-- inci read in English, so her inbox was written in English; then she
-- switches to Turkish. ozan, who never switched, keeps his rows as they are.
-- Rolled back, so the other tests do not see these rows.

begin;

do $$
begin
  if to_regprocedure('private.translate_inbox(uuid)') is null then
    raise notice 'skip  inbox language is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['inci', 'ozan']) h;
  update public.profiles set name = initcap(handle) where id in (select id from tests.ids where handle in ('inci', 'ozan'));
  update public.profiles set language = 'en' where id = tests.id('inci');
  insert into public.notifications (recipient, actor, kind, title, body, path) values
    (tests.id('inci'), tests.id('ozan'), 'postit', 'Ozan left you a post-it', 'In “Aylak Adam”', '/book/a'),
    (tests.id('inci'), tests.id('ozan'), 'postit', 'Ozan left you a post-it', 'In “A book”', '/book/b'),
    (tests.id('inci'), tests.id('ozan'), 'note', 'Ozan left a note', '“Tutunamayanlar”: it opens when you reach page 42.', '/book/c'),
    (tests.id('inci'), tests.id('ozan'), 'follow', 'Ozan started following you', 'Follow them back and you’ll be friends.', '/friend/o'),
    (tests.id('inci'), tests.id('ozan'), 'follow', 'Ozan started following you', 'You’re friends now.', '/friend/p'),
    (tests.id('inci'), tests.id('ozan'), 'invite', 'Ozan invited you to a challenge', '“Kışın 10 kitap”. Open your profile to join.', '/profile'),
    (tests.id('inci'), tests.id('ozan'), 'joined', 'Winter reads', 'Ozan joined your challenge.', '/challenge/x'),
    (tests.id('inci'), tests.id('ozan'), 'reply', 'Ozan replied to your comment', 'Ben de öyle düşünmüştüm', '/post/1'),
    (tests.id('inci'), tests.id('ozan'), 'postit', 'Ozan left you a post-it', 'In “A title cut sho', '/book/d'),
    (tests.id('ozan'), tests.id('inci'), 'postit', 'Inci left you a post-it', 'In “Aylak Adam”', '/book/a');
end;
$$;

-- inci switches to Turkish herself.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'inci') then return; end if;
  perform tests.act_as(tests.id('inci'));
  update public.profiles set language = 'tr' where id = tests.id('inci');
  execute 'reset role';
  perform tests.check(
    (select title || ' / ' || body from public.notifications where recipient = tests.id('inci') and path = '/book/a')
      = 'Ozan sana bir post-it bıraktı / “Aylak Adam” kitabında',
    'a post-it is said again in Turkish');
  perform tests.check(
    (select body from public.notifications where recipient = tests.id('inci') and path = '/book/b') = '“Bir kitap” kitabında',
    '"A book" becomes "Bir kitap"');
  perform tests.check(
    (select title || ' / ' || body from public.notifications where recipient = tests.id('inci') and path = '/book/c')
      = 'Ozan bir not bıraktı / “Tutunamayanlar”, 42. sayfaya gelince açılır.',
    'a note keeps its book and page');
  perform tests.check(
    (select body from public.notifications where recipient = tests.id('inci') and path = '/friend/o') = 'Sen de takip edersen arkadaş olursunuz.',
    'a follow back is in Turkish');
  perform tests.check(
    (select body from public.notifications where recipient = tests.id('inci') and path = '/friend/p') = 'Artık arkadaşsınız.',
    'and so is a mutual one');
  perform tests.check(
    (select title || ' / ' || body from public.notifications where recipient = tests.id('inci') and path = '/profile')
      = 'Ozan seni meydan okumaya çağırdı / “Kışın 10 kitap”. Katılmak için profiline bak.',
    'an invite is in Turkish');
  perform tests.check(
    (select title || ' / ' || body from public.notifications where recipient = tests.id('inci') and path = '/challenge/x')
      = 'Winter reads / Ozan meydan okumana katıldı.',
    'a joined challenge keeps its own title');
  perform tests.check(
    (select title || ' / ' || body from public.notifications where recipient = tests.id('inci') and path = '/post/1')
      = 'Ozan yorumuna yanıt verdi / Ben de öyle düşünmüştüm',
    'a reply keeps its words');
  perform tests.check(
    (select title || ' / ' || body from public.notifications where recipient = tests.id('inci') and path = '/book/d')
      = 'Ozan sana bir post-it bıraktı / In “A title cut sho',
    'a text cut short stays as it was');
  perform tests.check(
    (select title from public.notifications where recipient = tests.id('ozan')) = 'Inci left you a post-it',
    'nobody else''s inbox changes');
end $$;

-- And back to English: the same words as before.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'inci') then return; end if;
  update public.profiles set language = 'en' where id = tests.id('inci');
  perform tests.check(
    (select body from public.notifications where recipient = tests.id('inci') and path = '/book/c')
      = '“Tutunamayanlar”: it opens when you reach page 42.',
    'back in English, word for word');
  perform tests.check(
    (select body from public.notifications where recipient = tests.id('inci') and path = '/book/b') = 'In “A book”',
    'and "Bir kitap" is "A book" again');
end $$;

-- A name that looks like a phrase is left alone: only whole texts match.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'inci') then return; end if;
  perform tests.check(
    private.translated('Ozan (a.k.a. [x]) left a note', array['note_title'], 'tr') = 'Ozan (a.k.a. [x]) bir not bıraktı',
    'a name with pattern characters comes through');
  perform tests.check(
    private.translated('Something else', array['note_title'], 'tr') = 'Something else',
    'a text from no phrase stays');
end $$;

-- Readers cannot call the helpers.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'inci') then return; end if;
  perform tests.act_as(tests.id('inci'));
  begin
    perform private.translate_inbox(tests.id('ozan'));
    perform tests.check(false, 'readers cannot rewrite an inbox');
  exception when insufficient_privilege then
    perform tests.check(true, 'readers cannot rewrite an inbox');
  end;
  execute 'reset role';
end $$;
rollback;
