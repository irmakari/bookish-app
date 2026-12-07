-- Editing posts and comments, and the post's writer removing comments under
-- it. Runs once the draft is applied (docs/taslak/gonderi_duzenleme.sql, to
-- become 20261207010000_gonderi_duzenleme.sql).
--
-- derya posts and eylul comments on it; mete is a reader passing by.

do $$
begin
  if to_regprocedure('private.stamp_edit()') is null then
    raise notice 'skip  editing is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['derya', 'eylul', 'mete']) h;
  insert into public.books (id, title, pages) values ('e1', 'Düzenleme Kitabı', 300) on conflict do nothing;
  insert into public.posts (id, user_id, kind, book_id, page, body) values
    ('00000000-0000-0000-0000-0000000ed001', tests.id('derya'), 'quote', 'e1', 12, 'ilk hali');
  insert into public.comments (id, post_id, user_id, body) values
    ('00000000-0000-0000-0000-0000000edc01', '00000000-0000-0000-0000-0000000ed001', tests.id('eylul'), 'eylulun yorumu'),
    ('00000000-0000-0000-0000-0000000edc02', '00000000-0000-0000-0000-0000000ed001', tests.id('mete'), 'metein yorumu');
end;
$$;

-- derya edits her post: words, page and stars change and the stamp appears.
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'derya') then return; end if;
  perform tests.act_as(tests.id('derya'));
  perform tests.check(
    (select edited_at is null from public.posts where id = '00000000-0000-0000-0000-0000000ed001'),
    'edit: a new post is not marked edited');
  update public.posts set body = 'düzeltilmiş hali', page = 14 where id = '00000000-0000-0000-0000-0000000ed001';
  perform tests.check(
    (select body = 'düzeltilmiş hali' and page = 14 and edited_at is not null from public.posts where id = '00000000-0000-0000-0000-0000000ed001'),
    'edit: derya changes her post and it is marked edited');
  begin
    update public.posts set book_id = 'f1' where id = '00000000-0000-0000-0000-0000000ed001';
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'edit: the book of a post cannot change');
  begin
    update public.posts set kind = 'update' where id = '00000000-0000-0000-0000-0000000ed001';
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'edit: the kind of a post cannot change');
  begin
    update public.posts set edited_at = null where id = '00000000-0000-0000-0000-0000000ed001';
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'edit: the edited mark cannot be taken off');
  begin
    update public.posts set user_id = tests.id('mete') where id = '00000000-0000-0000-0000-0000000ed001';
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'edit: a post cannot be handed to someone else');
end $$;
rollback;

-- Saving without a change leaves no mark.
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'derya') then return; end if;
  perform tests.act_as(tests.id('derya'));
  update public.posts set body = 'ilk hali' where id = '00000000-0000-0000-0000-0000000ed001';
  perform tests.check(
    (select edited_at is null from public.posts where id = '00000000-0000-0000-0000-0000000ed001'),
    'edit: saving the same words leaves no mark');
end $$;
rollback;

-- Nobody else edits derya's post, nor eylul's comment.
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'derya') then return; end if;
  perform tests.act_as(tests.id('mete'));
  update public.posts set body = 'sahte' where id = '00000000-0000-0000-0000-0000000ed001';
  update public.comments set body = 'sahte' where id = '00000000-0000-0000-0000-0000000edc01';
  execute 'reset role';
  perform tests.check(
    (select body from public.posts where id = '00000000-0000-0000-0000-0000000ed001') = 'ilk hali',
    'edit: mete cannot change derya''s post');
  perform tests.check(
    (select body from public.comments where id = '00000000-0000-0000-0000-0000000edc01') = 'eylulun yorumu',
    'edit: mete cannot change eylul''s comment');
  perform tests.act_as(tests.id('derya'));
  update public.comments set body = 'sahte' where id = '00000000-0000-0000-0000-0000000edc01';
  execute 'reset role';
  perform tests.check(
    (select body from public.comments where id = '00000000-0000-0000-0000-0000000edc01') = 'eylulun yorumu',
    'edit: the post''s writer cannot reword a comment either');
end $$;
rollback;

-- eylul edits her comment, within the same limits as a new one.
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'derya') then return; end if;
  perform tests.act_as(tests.id('eylul'));
  update public.comments set body = 'eylulun düzeltilmiş yorumu' where id = '00000000-0000-0000-0000-0000000edc01';
  perform tests.check(
    (select body = 'eylulun düzeltilmiş yorumu' and edited_at is not null from public.comments where id = '00000000-0000-0000-0000-0000000edc01'),
    'edit: eylul changes her comment and it is marked edited');
  begin
    update public.comments set body = '' where id = '00000000-0000-0000-0000-0000000edc01';
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'edit: a comment cannot be emptied');
  begin
    update public.comments set post_id = '00000000-0000-0000-0000-00000000f002' where id = '00000000-0000-0000-0000-0000000edc01';
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'edit: a comment cannot move to another post');
end $$;
rollback;

-- derya removes comments under her post; mete cannot remove eylul's.
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'derya') then return; end if;
  perform tests.act_as(tests.id('mete'));
  delete from public.comments where id = '00000000-0000-0000-0000-0000000edc01';
  perform tests.check(
    exists (select 1 from public.comments where id = '00000000-0000-0000-0000-0000000edc01'),
    'remove: mete cannot remove eylul''s comment');
  perform tests.act_as(tests.id('derya'));
  delete from public.comments where id = '00000000-0000-0000-0000-0000000edc01';
  perform tests.check(
    not exists (select 1 from public.comments where id = '00000000-0000-0000-0000-0000000edc01'),
    'remove: derya removes eylul''s comment under her post');
  perform tests.check(
    exists (select 1 from public.comments where id = '00000000-0000-0000-0000-0000000edc02'),
    'remove: and only that one');
end $$;
rollback;
