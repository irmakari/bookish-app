-- The review's moderation gaps (supabase/migrations/20261212020000_moderasyon_ek.sql): what a
-- suspended reader could still write or show, a removed club staying
-- removed, and the admin functions closed to anon. Runs once that draft is
-- applied.
--
-- ek.askida gets suspended; ek.okur is their friend and shares a club and a
-- challenge with them; ek.sahip owns the club ek.askida sits in and a club
-- that gets reported; ek.yonetici is an admin.

do $$
begin
  if to_regprocedure('public.admin_restore_club(uuid)') is null then
    raise notice 'skip  moderation gaps are not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h)
  from unnest(array['ek.askida', 'ek.okur', 'ek.sahip', 'ek.yonetici']) h;
  insert into public.admins (user_id) values (tests.id('ek.yonetici'));
  perform tests.friends(tests.id('ek.askida'), tests.id('ek.okur'));
  perform tests.friends(tests.id('ek.askida'), tests.id('ek.sahip'));
  update public.profiles set library_visibility = 'public' where id = tests.id('ek.askida');
  insert into public.books (id, title, pages) values ('ek-kitap', 'Ek Kitap', 300), ('ek-kitap2', 'Ek Kitap 2', 200) on conflict do nothing;
  insert into public.user_books (user_id, book_id, status, page) values
    (tests.id('ek.askida'), 'ek-kitap', 'reading', 120),
    (tests.id('ek.okur'), 'ek-kitap', 'reading', 1);
  insert into public.shelf_layouts (user_id, entries) values (tests.id('ek.askida'), '[]');
  insert into public.posts (id, user_id, kind, body) values
    ('00000000-0000-0000-0000-00000000e101', tests.id('ek.okur'), 'update', 'okurun gönderisi');
  insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-00000000e101', tests.id('ek.askida'));
  insert into public.comments (id, post_id, user_id, body) values
    ('00000000-0000-0000-0000-00000000e102', '00000000-0000-0000-0000-00000000e101', tests.id('ek.okur'), 'okurun yorumu');
  insert into public.comment_likes (comment_id, user_id) values ('00000000-0000-0000-0000-00000000e102', tests.id('ek.askida'));
  insert into public.notes (user_id, book_id, page, body, shared) values (tests.id('ek.askida'), 'ek-kitap', 50, 'ileride', true);
  insert into public.challenges (id, title, kind, target, starts_on, ends_on, owner) values
    ('00000000-0000-0000-0000-00000000e201', 'Ek', 'picked', 3, current_date, current_date + 30, tests.id('ek.okur'));
  insert into public.challenge_members (challenge_id, user_id) values
    ('00000000-0000-0000-0000-00000000e201', tests.id('ek.okur')),
    ('00000000-0000-0000-0000-00000000e201', tests.id('ek.askida'));
  insert into public.challenge_books (challenge_id, user_id, book_id) values
    ('00000000-0000-0000-0000-00000000e201', tests.id('ek.askida'), 'ek-kitap');
  -- ek.askida's open club, and ek.sahip's club where both readers sit.
  insert into public.clubs (id, name, about, owner, is_public, max_members) values
    ('00000000-0000-0000-0000-00000000e301', 'Askıdakinin Kulübü', 'tanıtım', tests.id('ek.askida'), false, 10),
    ('00000000-0000-0000-0000-00000000e302', 'Sahibin Kulübü', 'tanıtım', tests.id('ek.sahip'), false, 10),
    ('00000000-0000-0000-0000-00000000e303', 'Kötü Kulüp', 'kötü tanıtım', tests.id('ek.sahip'), false, 10);
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-00000000e301', tests.id('ek.askida'), 'owner'),
    ('00000000-0000-0000-0000-00000000e302', tests.id('ek.sahip'), 'owner'),
    ('00000000-0000-0000-0000-00000000e302', tests.id('ek.askida'), 'member'),
    ('00000000-0000-0000-0000-00000000e302', tests.id('ek.okur'), 'member'),
    ('00000000-0000-0000-0000-00000000e303', tests.id('ek.sahip'), 'owner');
  insert into public.room_sessions (id, club_id, user_id, seat, day) values
    ('00000000-0000-0000-0000-00000000e401', '00000000-0000-0000-0000-00000000e302', tests.id('ek.askida'), 'pencere', current_date);
  perform tests.act_as(tests.id('ek.yonetici'));
  perform public.admin_suspend(tests.id('ek.askida'), 'deneme');
  execute 'reset role';
end;
$$;

-- ── What a suspended reader left behind is hidden from others ───────────────
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'ek.askida') then return; end if;
  perform tests.act_as(tests.id('ek.okur'));
  perform tests.check(not exists (select 1 from public.user_books where user_id = tests.id('ek.askida')), 'suspended: their shelf is hidden');
  perform tests.check(not exists (select 1 from public.shelf_layouts where user_id = tests.id('ek.askida')), 'suspended: their shelf layout is hidden');
  perform tests.check(not exists (select 1 from public.post_likes where user_id = tests.id('ek.askida')), 'suspended: their post likes are hidden');
  perform tests.check(not exists (select 1 from public.comment_likes where user_id = tests.id('ek.askida')), 'suspended: their comment likes are hidden');
  perform tests.check(not exists (select 1 from public.challenge_books where user_id = tests.id('ek.askida')), 'suspended: their challenge books are hidden');
  perform tests.check(not exists (select 1 from public.room_sessions where user_id = tests.id('ek.askida')), 'suspended: their seat in the room is hidden');
  perform tests.check(not exists (select 1 from public.locked_note_markers('ek-kitap') where user_id = tests.id('ek.askida')),
    'suspended: their locked note markers are hidden');
  perform tests.check(exists (select 1 from public.user_books where user_id = tests.id('ek.okur')), 'others: one''s own shelf still shows');
end $$;
rollback;

begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'ek.askida') then return; end if;
  -- The open club is opened here so no other test file sees it.
  update public.clubs set is_public = true where id = '00000000-0000-0000-0000-00000000e301';
  perform tests.act_as(tests.id('ek.okur'));
  perform tests.check(not exists (select 1 from public.open_clubs() where id = '00000000-0000-0000-0000-00000000e301'),
    'suspended: their open club is not listed');
  begin
    perform public.join_open_club('00000000-0000-0000-0000-00000000e301'); ok := false;
  exception when others then ok := sqlstate = 'P0002'; end;
  perform tests.check(ok, 'suspended: their open club cannot be joined');
end $$;
rollback;

-- ── …and sees their own ─────────────────────────────────────────────────────
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'ek.askida') then return; end if;
  perform tests.act_as(tests.id('ek.askida'));
  perform tests.check(exists (select 1 from public.user_books where user_id = tests.id('ek.askida')), 'suspended: still sees their own shelf');
  perform tests.check(exists (select 1 from public.shelf_layouts where user_id = tests.id('ek.askida')), 'suspended: still sees their own layout');
end $$;
rollback;

-- ── What a suspended reader can no longer write ─────────────────────────────
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'ek.askida') then return; end if;
  perform tests.act_as(tests.id('ek.askida'));
  begin
    insert into public.books (id, title, pages, created_by) values (gen_random_uuid()::text, 'Uydurma Başlık', 10, tests.id('ek.askida'));
    ok := false;
  exception when others then ok := sqlerrm = 'Account suspended'; end;
  perform tests.check(ok, 'suspended: cannot add a book by hand to the shared catalogue');
  begin
    perform public.invite_to_challenge('00000000-0000-0000-0000-00000000e201', array[tests.id('ek.sahip')]); ok := false;
  exception when others then ok := sqlerrm = 'Account suspended'; end;
  perform tests.check(ok, 'suspended: cannot invite friends to a challenge');
  begin
    insert into public.challenge_books (challenge_id, user_id, book_id)
      values ('00000000-0000-0000-0000-00000000e201', tests.id('ek.askida'), 'ek-kitap2');
    ok := false;
  exception when others then ok := sqlerrm = 'Account suspended'; end;
  perform tests.check(ok, 'suspended: cannot tick a challenge book');
  begin
    perform public.enter_room('00000000-0000-0000-0000-00000000e302', 'kapi', 'ek-kitap', current_date); ok := false;
  exception when others then ok := sqlerrm = 'Account suspended'; end;
  perform tests.check(ok, 'suspended: cannot sit down in the reading room');
  begin
    update public.profiles set avatar = '{"body": 2}' where id = tests.id('ek.askida'); ok := false;
  exception when others then ok := sqlerrm = 'Account suspended'; end;
  perform tests.check(ok, 'suspended: cannot change the reading room avatar');
end $$;
rollback;

-- The room's own rows are written only through functions; the trigger is
-- tried directly, as the reader, with the table's rights lifted.
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'ek.askida') then return; end if;
  perform tests.act_as(tests.id('ek.askida'));
  execute 'reset role';
  update public.room_sessions set ended_at = now() where id = '00000000-0000-0000-0000-00000000e401';
  perform tests.check((select ended_at is not null from public.room_sessions where id = '00000000-0000-0000-0000-00000000e401'),
    'suspended: can still get up from the room');
  begin
    update public.room_sessions set seat = 'kose' where id = '00000000-0000-0000-0000-00000000e401'; ok := false;
  exception when others then ok := sqlerrm = 'Account suspended'; end;
  perform tests.check(ok, 'suspended: cannot move to another seat');
end $$;
rollback;

-- ── A removed club stays removed ────────────────────────────────────────────
begin;
do $$
declare ok boolean; rid uuid;
begin
  if not exists (select 1 from tests.ids where handle = 'ek.sahip') then return; end if;
  update public.clubs set is_public = true where id = '00000000-0000-0000-0000-00000000e303';
  update public.profiles set language = 'en' where id = tests.id('ek.sahip');
  perform tests.act_as(tests.id('ek.okur'));
  insert into public.reports (kind, target_id, reason) values ('club', '00000000-0000-0000-0000-00000000e303', 'inappropriate');
  perform tests.act_as(tests.id('ek.yonetici'));
  select id into rid from public.admin_reports() where target_id = '00000000-0000-0000-0000-00000000e303';
  perform tests.check(public.admin_resolve_report(rid, 'remove'), 'admin: removes the reported club');
  execute 'reset role';
  perform tests.check(
    (select name = 'Book club' and about = '' and not is_public and moderated_at is not null
     from public.clubs where id = '00000000-0000-0000-0000-00000000e303'),
    'removed club: the stand-in name is in the owner''s language, closed and marked');

  perform tests.act_as(tests.id('ek.sahip'));
  begin
    update public.clubs set name = 'Kötü Kulüp' where id = '00000000-0000-0000-0000-00000000e303'; ok := false;
  exception when others then ok := sqlerrm = 'Club moderated'; end;
  perform tests.check(ok, 'removed club: the owner cannot write the name back');
  begin
    update public.clubs set about = 'kötü tanıtım' where id = '00000000-0000-0000-0000-00000000e303'; ok := false;
  exception when others then ok := sqlerrm = 'Club moderated'; end;
  perform tests.check(ok, 'removed club: the owner cannot write the about back');
  begin
    update public.clubs set is_public = true where id = '00000000-0000-0000-0000-00000000e303'; ok := false;
  exception when others then ok := sqlerrm = 'Club moderated'; end;
  perform tests.check(ok, 'removed club: the owner cannot open it again');
  update public.clubs set color = '#223344', max_members = 12 where id = '00000000-0000-0000-0000-00000000e303';
  perform tests.check((select max_members = 12 from public.clubs where id = '00000000-0000-0000-0000-00000000e303'),
    'removed club: the owner still sets colour and seats');
  perform tests.check(not public.admin_restore_club('00000000-0000-0000-0000-00000000e303'), 'removed club: a reader cannot lift it');

  perform tests.act_as(tests.id('ek.yonetici'));
  perform tests.check(public.admin_restore_club('00000000-0000-0000-0000-00000000e303'), 'admin: lifts the removal');
  perform tests.act_as(tests.id('ek.sahip'));
  update public.clubs set name = 'Yeni Ad' where id = '00000000-0000-0000-0000-00000000e303';
  perform tests.check((select name = 'Yeni Ad' from public.clubs where id = '00000000-0000-0000-0000-00000000e303'),
    'restored club: the owner names it again');
end $$;
rollback;

begin;
do $$
declare rid uuid;
begin
  if not exists (select 1 from tests.ids where handle = 'ek.sahip') then return; end if;
  update public.clubs set is_public = true where id = '00000000-0000-0000-0000-00000000e303';
  perform tests.act_as(tests.id('ek.okur'));
  insert into public.reports (kind, target_id, reason) values ('club', '00000000-0000-0000-0000-00000000e303', 'spam');
  perform tests.act_as(tests.id('ek.yonetici'));
  select id into rid from public.admin_reports() where target_id = '00000000-0000-0000-0000-00000000e303';
  perform public.admin_resolve_report(rid, 'remove');
  -- Read as the database: the admin is not a member of the club.
  execute 'reset role';
  perform tests.check((select name = 'Kulüp' from public.clubs where id = '00000000-0000-0000-0000-00000000e303'),
    'removed club: a Turkish owner gets the Turkish stand-in');
  perform tests.act_as(tests.id('ek.okur'));
  perform tests.check(not exists (select 1 from public.open_clubs() where id = '00000000-0000-0000-0000-00000000e303'),
    'removed club: not listed among open clubs');
end $$;
rollback;

-- ── Admin functions are closed to anon ──────────────────────────────────────
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'ek.sahip') then return; end if;
  execute 'set local role anon';
  begin
    perform public.admin_restore_club('00000000-0000-0000-0000-00000000e303'); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'anon: cannot call admin_restore_club');
  begin
    perform public.admin_suspend(tests.id('ek.askida'), 'x'); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'anon: cannot call admin_suspend');
  begin
    perform public.admin_resolve_report(gen_random_uuid(), 'remove'); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'anon: cannot call admin_resolve_report');
end $$;
rollback;
