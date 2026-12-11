-- Blocking and reporting. Runs once the draft is applied
-- (docs/taslak/engelleme_ve_sikayet.sql).
--
-- fatma blocks gul. They were friends; hale is a bystander; the admin is ilker.

do $$
declare post uuid; postit uuid; msg uuid;
begin
  if to_regclass('public.blocks') is null then
    raise notice 'skip  blocking is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['fatma', 'gul', 'hale', 'ilker']) h;
  insert into public.admins (user_id) values (tests.id('ilker'));
  insert into public.books (id, title, pages) values ('s1', 'Kitap', 100) on conflict do nothing;
  perform tests.friends(tests.id('fatma'), tests.id('gul'));
  perform tests.friends(tests.id('fatma'), tests.id('hale'));
  insert into public.user_books (user_id, book_id, status, page) values
    (tests.id('fatma'), 's1', 'reading', 50), (tests.id('gul'), 's1', 'reading', 60);
  update public.profiles set library_visibility = 'public' where id in (tests.id('fatma'), tests.id('gul'));
  insert into public.posts (id, user_id, kind, body) values
    ('00000000-0000-0000-0000-00000000a001', tests.id('fatma'), 'update', 'fatma yazdı'),
    ('00000000-0000-0000-0000-00000000a002', tests.id('gul'), 'update', 'gül yazdı');
  insert into public.comments (post_id, user_id, body) values
    ('00000000-0000-0000-0000-00000000a002', tests.id('hale'), 'hale yorumladı');
  insert into public.postits (id, from_user, to_user, book_id, body) values
    ('00000000-0000-0000-0000-00000000b001', tests.id('gul'), tests.id('fatma'), 's1', 'gülden');
  insert into public.notes (user_id, book_id, page, body, shared) values (tests.id('gul'), 's1', 10, 'gülün notu', true);
  insert into public.clubs (id, name, owner) values ('00000000-0000-0000-0000-0000000000c2', 'Kulüp 2', tests.id('fatma'));
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-0000000000c2', tests.id('fatma'), 'owner'),
    ('00000000-0000-0000-0000-0000000000c2', tests.id('gul'), 'member'),
    ('00000000-0000-0000-0000-0000000000c2', tests.id('hale'), 'member');
  insert into public.club_messages (id, club_id, user_id, body) values
    ('00000000-0000-0000-0000-00000000c001', '00000000-0000-0000-0000-0000000000c2', tests.id('gul'), 'gülün mesajı');
end;
$$;

-- Before the block
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'fatma') then return; end if;
  perform tests.act_as(tests.id('fatma'));
  perform tests.check(exists (select 1 from public.posts where user_id = tests.id('gul')), 'before: fatma sees gül''s post');
  perform tests.check(private.is_friend(tests.id('gul')), 'before: fatma and gül are friends');
end $$;
rollback;

-- fatma blocks gül (kept for the rest of the file)
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'fatma') then return; end if;
  perform tests.act_as(tests.id('fatma'));
  insert into public.blocks (blocked) values (tests.id('gul'));
  execute 'reset role';
end $$;

begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'fatma') then return; end if;
  perform tests.check(not exists (select 1 from public.follows where (follower, followee) in
                        ((tests.id('fatma'), tests.id('gul')), (tests.id('gul'), tests.id('fatma')))),
                      'block: follows are gone both ways');
  perform tests.act_as(tests.id('fatma'));
  perform tests.check(not exists (select 1 from public.posts where user_id = tests.id('gul')), 'fatma no longer sees gül''s posts');
  perform tests.check(not exists (select 1 from public.postits where from_user = tests.id('gul')), 'fatma no longer sees gül''s post-it');
  perform tests.check(not exists (select 1 from public.notes where user_id = tests.id('gul')), 'fatma no longer sees gül''s notes');
  perform tests.check(not exists (select 1 from public.user_books where user_id = tests.id('gul')), 'fatma no longer sees gül''s public shelf');
  perform tests.check(not exists (select 1 from public.club_messages where user_id = tests.id('gul')), 'fatma no longer sees gül''s club messages');
  perform tests.check(exists (select 1 from public.profiles where id = tests.id('gul')), 'gül''s name still shows (club lists)');
  perform tests.check(exists (select 1 from public.blocks where blocked = tests.id('gul')), 'fatma sees whom she blocked');
  perform tests.act_as(tests.id('gul'));
  perform tests.check(not exists (select 1 from public.posts where user_id = tests.id('fatma')), 'gül no longer sees fatma''s posts');
  perform tests.check(not exists (select 1 from public.blocks), 'gül cannot see that she was blocked');
  perform tests.act_as(tests.id('hale'));
  perform tests.check((select count(*) from public.posts) = 2, 'hale still sees both posts');
  perform tests.check(exists (select 1 from public.club_messages where user_id = tests.id('gul')), 'hale still sees gül''s club message');
end $$;
rollback;

begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'fatma') then return; end if;
  perform tests.act_as(tests.id('gul'));
  begin
    insert into public.follows (follower, followee) values (tests.id('gul'), tests.id('fatma')); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'gül cannot follow fatma again');
  begin
    insert into public.comments (post_id, user_id, body) values ('00000000-0000-0000-0000-00000000a001', tests.id('gul'), 'yorum'); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'gül cannot comment on fatma''s post');
  begin
    insert into public.postits (from_user, to_user, book_id, body) values (tests.id('gul'), tests.id('fatma'), 's1', 'yine'); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'gül cannot leave fatma a post-it');
  perform tests.act_as(tests.id('hale'));
  insert into public.comments (post_id, user_id, body) values ('00000000-0000-0000-0000-00000000a001', tests.id('hale'), 'hale yine');
  perform tests.check(true, 'hale still comments on fatma''s post');
end $$;
rollback;

-- Unblocking lets them see each other again (they follow afresh)
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'fatma') then return; end if;
  perform tests.act_as(tests.id('fatma'));
  delete from public.blocks where blocked = tests.id('gul');
  perform tests.check(exists (select 1 from public.posts where user_id = tests.id('gul')), 'unblock: fatma sees gül''s posts again');
end $$;
rollback;

-- Reports
begin;
do $$
declare ok boolean; rid uuid;
begin
  if not exists (select 1 from tests.ids where handle = 'fatma') then return; end if;
  perform tests.act_as(tests.id('hale'));
  insert into public.reports (kind, target_id, reason, details) values
    ('post', '00000000-0000-0000-0000-00000000a002', 'spam', 'reklam') returning id into rid;
  -- Read as the database: once moderation is applied the reporter cannot
  -- read the copy (moderation.test.sql checks that).
  execute 'reset role';
  perform tests.check((select excerpt from public.reports where id = rid) = 'gül yazdı', 'report: the text is copied from the post');
  perform tests.check((select reported from public.reports where id = rid) = tests.id('gul'), 'report: the author is filled in');
  perform tests.act_as(tests.id('hale'));
  begin
    insert into public.reports (kind, target_id, reason, excerpt, reported) values
      ('comment', gen_random_uuid(), 'spam', 'uydurma', tests.id('fatma')); ok := false;
  exception when others then ok := sqlstate = 'P0002'; end;
  perform tests.check(ok, 'report: nothing that does not exist can be reported');
  begin
    insert into public.reports (kind, target_id, reason) values ('profile', tests.id('hale'), 'other'); ok := false;
  exception when others then ok := true; end;
  perform tests.check(ok, 'report: cannot report yourself');
  begin
    update public.reports set status = 'dismissed' where id = rid;
    ok := (select status from public.reports where id = rid) = 'open';
  exception when others then ok := true; end;
  perform tests.check(ok, 'report: the reporter cannot close it');
  perform tests.check(not exists (select 1 from public.admin_reports()), 'report: a reader gets nothing from admin_reports');
  perform tests.check(not public.admin_resolve_report(rid, 'remove'), 'report: a reader cannot resolve it');
  perform tests.act_as(tests.id('gul'));
  perform tests.check(not exists (select 1 from public.reports), 'report: gül cannot see she was reported');
  perform tests.act_as(tests.id('ilker'));
  perform tests.check((select count(*) from public.admin_reports()) = 1, 'admin: sees the open report');
  perform tests.check(public.admin_resolve_report(rid, 'remove'), 'admin: removes the post');
  execute 'reset role';
  perform tests.check(not exists (select 1 from public.posts where id = '00000000-0000-0000-0000-00000000a002'), 'admin: the post is gone');
  perform tests.check((select status from public.reports where id = rid) = 'removed', 'admin: the report is closed as removed');
end $$;
rollback;

begin;
do $$
declare ok boolean; i int;
begin
  if not exists (select 1 from tests.ids where handle = 'fatma') then return; end if;
  perform tests.act_as(tests.id('hale'));
  for i in 1..20 loop
    insert into public.reports (kind, target_id, reason) values ('profile', tests.id('gul'), 'spam');
  end loop;
  begin
    insert into public.reports (kind, target_id, reason) values ('profile', tests.id('gul'), 'spam'); ok := false;
  exception when others then ok := sqlerrm like 'Too many reports%'; end;
  perform tests.check(ok, 'report: at most 20 a day');
end $$;
rollback;
