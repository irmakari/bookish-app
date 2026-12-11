-- Suspending accounts, clearing profiles, club and club-note reports, the
-- admin's report notification and the block gaps. Runs once the draft is
-- applied (supabase/migrations/20261212010000_moderasyon.sql).
--
-- mod.yazar is the one who gets suspended; mod.okur owns a club where
-- mod.yazar and mod.uye are members; mod.disari is not a member;
-- mod.yonetici is an admin with a phone.

do $$
begin
  if to_regclass('public.suspensions') is null then
    raise notice 'skip  moderation is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h)
  from unnest(array['mod.yazar', 'mod.okur', 'mod.uye', 'mod.disari', 'mod.yonetici']) h;
  insert into public.admins (user_id) values (tests.id('mod.yonetici'));
  insert into public.push_tokens (token, user_id, platform) values ('ExponentPushToken[mod-yonetici]', tests.id('mod.yonetici'), 'ios');
  insert into public.books (id, title, pages) values ('mod-kitap', 'Kitap', 100) on conflict do nothing;
  update public.profiles set name = 'Kötü Ad', bio = 'kötü tanıtım', city = 'Şehir' where id = tests.id('mod.yazar');
  insert into public.posts (id, user_id, kind, body) values
    ('00000000-0000-0000-0000-0000000d0a01', tests.id('mod.yazar'), 'update', 'yazarın gönderisi'),
    ('00000000-0000-0000-0000-0000000d0a02', tests.id('mod.okur'), 'update', 'okurun gönderisi');
  insert into public.comments (id, post_id, user_id, body) values
    ('00000000-0000-0000-0000-0000000d0b01', '00000000-0000-0000-0000-0000000d0a02', tests.id('mod.uye'), 'üyenin yorumu');
  insert into public.clubs (id, name, about, owner, is_public) values
    ('00000000-0000-0000-0000-0000000d0c01', 'Gizli Kulüp', 'kötü tanıtım', tests.id('mod.okur'), false),
    ('00000000-0000-0000-0000-0000000d0c02', 'Açık Kulüp', 'açık tanıtım', tests.id('mod.okur'), false);
  -- Opened only inside the checks below, so the open-clubs tests see no stranger.
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-0000000d0c01', tests.id('mod.okur'), 'owner'),
    ('00000000-0000-0000-0000-0000000d0c01', tests.id('mod.yazar'), 'member'),
    ('00000000-0000-0000-0000-0000000d0c01', tests.id('mod.uye'), 'member'),
    ('00000000-0000-0000-0000-0000000d0c02', tests.id('mod.okur'), 'owner');
  insert into public.club_books (id, club_id, book_id) values
    ('00000000-0000-0000-0000-0000000d0d01', '00000000-0000-0000-0000-0000000d0c01', 'mod-kitap');
  insert into public.club_notes (id, club_book_id, user_id, page, body) values
    ('00000000-0000-0000-0000-0000000d0e01', '00000000-0000-0000-0000-0000000d0d01', tests.id('mod.yazar'), 5, 'yazarın notu'),
    ('00000000-0000-0000-0000-0000000d0e02', '00000000-0000-0000-0000-0000000d0d01', tests.id('mod.uye'), 6, 'üyenin notu');
  insert into public.lists (id, owner, title, visibility) values
    ('00000000-0000-0000-0000-0000000d0f01', tests.id('mod.uye'), 'Üyenin listesi', 'public');
end;
$$;

-- ── Suspending ──────────────────────────────────────────────────────────────
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mod.yazar') then return; end if;
  perform tests.act_as(tests.id('mod.okur'));
  perform tests.check(not public.admin_suspend(tests.id('mod.yazar'), 'deneme'), 'a reader cannot suspend anyone');
  perform tests.check(not exists (select 1 from public.admin_suspended()), 'a reader sees no suspended list');
  perform tests.act_as(tests.id('mod.yonetici'));
  perform tests.check(not public.admin_suspend(tests.id('mod.yonetici'), 'ben'), 'the admin cannot suspend themselves');
  perform tests.check(not public.admin_suspend(gen_random_uuid(), 'yok'), 'nobody who does not exist is suspended');
end $$;
rollback;

-- Kept for the next blocks: mod.yazar is suspended.
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mod.yazar') then return; end if;
  perform tests.act_as(tests.id('mod.yonetici'));
  perform tests.check(public.admin_suspend(tests.id('mod.yazar'), 'hakaret'), 'the admin suspends a reader');
  perform tests.check(exists (select 1 from public.admin_suspended() where user_id = tests.id('mod.yazar') and reason = 'hakaret'), 'the admin sees the suspension');
  execute 'reset role';
end $$;

-- What the suspended reader can no longer do
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'mod.yazar') then return; end if;
  begin
    perform tests.act_as(tests.id('mod.yazar'));
    insert into public.posts (user_id, kind, body) values (tests.id('mod.yazar'), 'thought', 'yeni');
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'suspended: cannot post');
  execute 'reset role';
  begin
    perform tests.act_as(tests.id('mod.yazar'));
    insert into public.comments (post_id, user_id, body) values ('00000000-0000-0000-0000-0000000d0a02', tests.id('mod.yazar'), 'yorum');
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'suspended: cannot comment');
  execute 'reset role';
  begin
    perform tests.act_as(tests.id('mod.yazar'));
    insert into public.club_messages (club_id, user_id, body) values ('00000000-0000-0000-0000-0000000d0c01', tests.id('mod.yazar'), 'mesaj');
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'suspended: cannot write in a club chat');
  execute 'reset role';
  begin
    perform tests.act_as(tests.id('mod.yazar'));
    insert into public.club_notes (club_book_id, user_id, page, body) values ('00000000-0000-0000-0000-0000000d0d01', tests.id('mod.yazar'), 1, 'not');
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'suspended: cannot write a club note');
  execute 'reset role';
  begin
    perform tests.act_as(tests.id('mod.yazar'));
    insert into public.follows (follower, followee) values (tests.id('mod.yazar'), tests.id('mod.okur'));
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'suspended: cannot follow');
  execute 'reset role';
  begin
    perform tests.act_as(tests.id('mod.yazar'));
    update public.profiles set bio = 'yeni kötü tanıtım' where id = tests.id('mod.yazar');
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'suspended: cannot change what others read on the profile');
  execute 'reset role';
  begin
    perform tests.act_as(tests.id('mod.yazar'));
    insert into public.notes (user_id, book_id, page, body, shared) values (tests.id('mod.yazar'), 'mod-kitap', 1, 'paylaşılan', true);
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'suspended: cannot share a note');
  execute 'reset role';
end $$;

-- What the suspended reader still can do, and sees
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mod.yazar') then return; end if;
  perform tests.act_as(tests.id('mod.yazar'));
  update public.profiles set language = 'en', goal = 30 where id = tests.id('mod.yazar');
  perform tests.check(true, 'suspended: still changes their own settings');
  insert into public.notes (user_id, book_id, page, body, shared) values (tests.id('mod.yazar'), 'mod-kitap', 2, 'kendime', false);
  perform tests.check(true, 'suspended: still keeps private notes');
  perform tests.check(exists (select 1 from public.posts where id = '00000000-0000-0000-0000-0000000d0a01'), 'suspended: still sees their own post');
  perform tests.check(exists (select 1 from public.suspensions where user_id = tests.id('mod.yazar')), 'suspended: sees their own suspension');
  delete from public.club_members where club_id = '00000000-0000-0000-0000-0000000d0c01' and user_id = tests.id('mod.yazar');
  perform tests.check(true, 'suspended: can still leave a club');
end $$;
rollback;

-- What others no longer see
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mod.yazar') then return; end if;
  perform tests.act_as(tests.id('mod.okur'));
  perform tests.check(not exists (select 1 from public.posts where id = '00000000-0000-0000-0000-0000000d0a01'), 'others do not see a suspended reader''s post');
  perform tests.check(not exists (select 1 from public.club_notes where id = '00000000-0000-0000-0000-0000000d0e01'), 'others do not see a suspended reader''s club note');
  perform tests.check(exists (select 1 from public.club_notes where id = '00000000-0000-0000-0000-0000000d0e02'), 'others still see everyone else''s club notes');
  perform tests.act_as(tests.id('mod.uye'));
  perform tests.check(not exists (select 1 from public.suspensions), 'readers do not see others'' suspensions');
end $$;
rollback;

-- Lifting it
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mod.yazar') then return; end if;
  perform tests.act_as(tests.id('mod.okur'));
  perform tests.check(not public.admin_unsuspend(tests.id('mod.yazar')), 'a reader cannot lift a suspension');
  perform tests.act_as(tests.id('mod.yonetici'));
  perform tests.check(public.admin_unsuspend(tests.id('mod.yazar')), 'the admin lifts the suspension');
  perform tests.act_as(tests.id('mod.yazar'));
  insert into public.posts (user_id, kind, body) values (tests.id('mod.yazar'), 'thought', 'geri döndüm');
  perform tests.check(true, 'after lifting: posts again');
  perform tests.act_as(tests.id('mod.okur'));
  perform tests.check(exists (select 1 from public.posts where id = '00000000-0000-0000-0000-0000000d0a01'), 'after lifting: others see the post again');
end $$;
rollback;

-- ── Clearing a profile ──────────────────────────────────────────────────────
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'mod.yazar') then return; end if;
  perform tests.act_as(tests.id('mod.okur'));
  perform tests.check(not public.admin_clear_profile(tests.id('mod.yazar'), true), 'a reader cannot clear a profile');
  perform tests.act_as(tests.id('mod.yonetici'));
  perform tests.check(public.admin_clear_profile(tests.id('mod.yazar')), 'the admin clears a profile');
  execute 'reset role';
  perform tests.check(
    (select name = '' and bio = '' and city = '' and handle = 'mod.yazar' from public.profiles where id = tests.id('mod.yazar')),
    'name, bio and city are cleared; the handle stays');
  perform tests.act_as(tests.id('mod.yonetici'));
  perform public.admin_clear_profile(tests.id('mod.yazar'), true);
  execute 'reset role';
  perform tests.check((select handle is null from public.profiles where id = tests.id('mod.yazar')), 'the handle goes too when asked');
end $$;
rollback;

-- ── Reports: clubs and club notes ───────────────────────────────────────────
begin;
do $$
declare ok boolean; rid uuid;
begin
  if not exists (select 1 from tests.ids where handle = 'mod.uye') then return; end if;
  perform tests.act_as(tests.id('mod.uye'));
  insert into public.reports (kind, target_id, reason) values ('club_note', '00000000-0000-0000-0000-0000000d0e01', 'inappropriate') returning id into rid;
  perform tests.check(true, 'a member reports a club note');
  begin
    perform (select excerpt from public.reports where id = rid);
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'the reporter cannot read the copied text');
  perform tests.check((select status from public.reports where id = rid) = 'open', 'the reporter still sees the report''s state');
  execute 'reset role';
  perform tests.check(
    (select excerpt = 'yazarın notu' and reported = tests.id('mod.yazar') from public.reports where id = rid),
    'the note and its writer are copied');
  perform tests.check(
    (select count(*) = 1 from public.push_outbox where recipient = tests.id('mod.yonetici') and kind = 'report' and path = '/admin'),
    'the admin gets a notification for the new report');
  perform tests.check(
    (select body like '%kulüp notu%' from public.push_outbox where recipient = tests.id('mod.yonetici') and kind = 'report'),
    'the notification says what kind was reported');
  perform tests.act_as(tests.id('mod.uye'));
  insert into public.reports (kind, target_id, reason) values ('club', '00000000-0000-0000-0000-0000000d0c01', 'inappropriate');
  execute 'reset role';
  perform tests.check(
    (select count(*) = 1 from public.push_outbox where recipient = tests.id('mod.yonetici') and kind = 'report'),
    'a second report within minutes does not notify again');
  perform tests.check(
    (select excerpt from public.reports where kind = 'club' and target_id = '00000000-0000-0000-0000-0000000d0c01') = 'Gizli Kulüp — kötü tanıtım',
    'the club''s name and about are copied');
end $$;
rollback;

begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'mod.disari') then return; end if;
  update public.clubs set is_public = true where id = '00000000-0000-0000-0000-0000000d0c02';
  perform tests.act_as(tests.id('mod.disari'));
  begin
    insert into public.reports (kind, target_id, reason) values ('club_note', '00000000-0000-0000-0000-0000000d0e01', 'spam');
    ok := false;
  exception when others then ok := sqlstate = 'P0002'; end;
  perform tests.check(ok, 'an outsider cannot report a note of a club they are not in');
  begin
    insert into public.reports (kind, target_id, reason) values ('club', '00000000-0000-0000-0000-0000000d0c01', 'spam');
    ok := false;
  exception when others then ok := sqlstate = 'P0002'; end;
  perform tests.check(ok, 'an outsider cannot report a closed club');
  insert into public.reports (kind, target_id, reason) values ('club', '00000000-0000-0000-0000-0000000d0c02', 'spam');
  perform tests.check(true, 'an outsider reports an open club');
end $$;
rollback;

-- The admin resolves them
begin;
do $$
declare note_report uuid; club_report uuid; profile_report uuid;
begin
  if not exists (select 1 from tests.ids where handle = 'mod.uye') then return; end if;
  update public.clubs set is_public = true where id = '00000000-0000-0000-0000-0000000d0c02';
  perform tests.act_as(tests.id('mod.disari'));
  insert into public.reports (kind, target_id, reason) values ('profile', tests.id('mod.uye'), 'spam');
  perform tests.act_as(tests.id('mod.okur'));
  insert into public.reports (kind, target_id, reason) values ('club_note', '00000000-0000-0000-0000-0000000d0e02', 'spam') returning id into note_report;
  insert into public.reports (kind, target_id, reason) values ('profile', tests.id('mod.uye'), 'inappropriate') returning id into profile_report;
  perform tests.act_as(tests.id('mod.uye'));
  insert into public.reports (kind, target_id, reason) values ('club', '00000000-0000-0000-0000-0000000d0c02', 'inappropriate') returning id into club_report;
  perform tests.act_as(tests.id('mod.yonetici'));
  perform tests.check(public.admin_resolve_report(note_report, 'remove'), 'the admin removes a club note');
  perform tests.check(public.admin_resolve_report(club_report, 'remove'), 'the admin clears a club');
  perform tests.check(public.admin_resolve_report(profile_report, 'remove'), 'the admin clears a reported profile');
  execute 'reset role';
  perform tests.check(not exists (select 1 from public.club_notes where id = '00000000-0000-0000-0000-0000000d0e02'), 'the club note is gone');
  perform tests.check(
    (select count(*) = 0 from public.reports where kind = 'club_note' and target_id = '00000000-0000-0000-0000-0000000d0e02' and status = 'open'),
    'every report on that note is closed');
  perform tests.check(
    (select name = 'Kulüp' and about = '' and not is_public from public.clubs where id = '00000000-0000-0000-0000-0000000d0c02'),
    'the club loses its name and about and leaves the open list');
  perform tests.check(exists (select 1 from public.club_members where club_id = '00000000-0000-0000-0000-0000000d0c02'), 'the club''s members stay');
  perform tests.check((select name = '' and bio = '' from public.profiles where id = tests.id('mod.uye')), 'the reported profile''s words are cleared');
end $$;
rollback;

-- ── Block gaps ──────────────────────────────────────────────────────────────
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'mod.okur') then return; end if;
  perform tests.follow(tests.id('mod.disari'), tests.id('mod.uye'));
  perform tests.act_as(tests.id('mod.okur'));
  perform tests.check(exists (select 1 from public.club_notes where id = '00000000-0000-0000-0000-0000000d0e02'), 'before: the owner sees the member''s note');
  perform tests.check(exists (select 1 from public.lists where id = '00000000-0000-0000-0000-0000000d0f01'), 'before: the owner sees the member''s public list');
  perform tests.check(exists (select 1 from public.follows where followee = tests.id('mod.uye')), 'before: the owner sees who follows the member');
  insert into public.blocks (blocked) values (tests.id('mod.uye'));
  perform tests.check(not exists (select 1 from public.club_notes where id = '00000000-0000-0000-0000-0000000d0e02'), 'blocked: the club note is hidden');
  perform tests.check(not exists (select 1 from public.lists where id = '00000000-0000-0000-0000-0000000d0f01'), 'blocked: the public list is hidden');
  perform tests.check(not exists (select 1 from public.follows where followee = tests.id('mod.uye')), 'blocked: who follows them is hidden');
  perform tests.act_as(tests.id('mod.uye'));
  begin
    insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-0000000d0a02', tests.id('mod.uye'));
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'blocked: cannot like the blocker''s post');
  perform tests.act_as(tests.id('mod.disari'));
  insert into public.comments (post_id, user_id, body) values ('00000000-0000-0000-0000-0000000d0a02', tests.id('mod.disari'), 'dışarıdan');
  perform tests.check(true, 'a bystander still comments');
end $$;
rollback;

begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'mod.disari') then return; end if;
  perform tests.act_as(tests.id('mod.disari'));
  insert into public.blocks (blocked) values (tests.id('mod.uye'));
  begin
    insert into public.comments (post_id, user_id, body, parent_id)
    values ('00000000-0000-0000-0000-0000000d0a02', tests.id('mod.disari'), 'yanıt', '00000000-0000-0000-0000-0000000d0b01');
    ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'blocked: cannot answer the blocked reader''s comment');
end $$;
rollback;
