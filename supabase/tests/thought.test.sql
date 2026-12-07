-- Quote colours, spoiler reviews, thought posts, answers to comments and
-- liking a comment. Runs once the draft is applied
-- (docs/taslak/dusunce_ve_yanitlar.sql, to become
-- 20261207040000_dusunce_ve_yanitlar.sql).
--
-- deniz posts; ozan comments and gets answered; sena answers and likes;
-- kaan has blocked ozan.

do $$
begin
  if to_regprocedure('private.push_reply()') is null then
    raise notice 'skip  thoughts and answers are not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['thdeniz', 'thozan', 'thsena', 'thkaan']) h;
  insert into public.books (id, title, pages) values ('d1', 'Düşünce Kitabı', 200) on conflict do nothing;
  insert into public.posts (id, user_id, kind, book_id, page, body) values
    ('00000000-0000-0000-0000-00000000d001', tests.id('thdeniz'), 'quote', 'd1', 5, 'bir alıntı'),
    ('00000000-0000-0000-0000-00000000d002', tests.id('thdeniz'), 'update', 'd1', 6, 'başka gönderi');
  insert into public.comments (id, post_id, user_id, body) values
    ('00000000-0000-0000-0000-00000000dc01', '00000000-0000-0000-0000-00000000d001', tests.id('thozan'), 'ozanın yorumu');
  insert into public.blocks (blocker, blocked) values (tests.id('thkaan'), tests.id('thozan'));
end;
$$;

-- deniz shares a thought with no book, and one with a coloured quote card.
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'thdeniz') then return; end if;
  perform tests.act_as(tests.id('thdeniz'));
  insert into public.posts (user_id, kind, body) values (tests.id('thdeniz'), 'thought', 'kitapsız bir düşünce');
  perform tests.check(true, 'thought: a thought without a book is shared');
  insert into public.posts (user_id, kind, book_id, body) values (tests.id('thdeniz'), 'thought', 'd1', 'kitaplı düşünce');
  perform tests.check(true, 'thought: a thought about a book is shared');
  insert into public.posts (user_id, kind, book_id, page, body, color)
    values (tests.id('thdeniz'), 'quote', 'd1', 3, 'renkli', '#B5485D');
  perform tests.check(true, 'thought: a quote card keeps its colour');
  begin
    insert into public.posts (user_id, kind, book_id, page, body, color)
      values (tests.id('thdeniz'), 'quote', 'd1', 3, 'renkli', 'red; drop');
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'thought: a colour must be a hex colour');
  update public.posts set color = '#2E4A3B' where id = '00000000-0000-0000-0000-00000000d001';
  perform tests.check(
    (select color = '#2E4A3B' from public.posts where id = '00000000-0000-0000-0000-00000000d001'),
    'thought: deniz changes her card''s colour');
  insert into public.posts (user_id, kind, book_id, rating, body, spoiler)
    values (tests.id('thdeniz'), 'finished', 'd1', 4, 'sonda ölüyor', true);
  perform tests.check(
    (select spoiler from public.posts where body = 'sonda ölüyor'),
    'thought: a review is marked as a spoiler');
end $$;
rollback;

-- sena answers ozan; ozan hears of it; deeper answers and answers across
-- posts are refused.
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'thsena') then return; end if;
  perform tests.act_as(tests.id('thsena'));
  insert into public.comments (id, post_id, user_id, body, parent_id) values
    ('00000000-0000-0000-0000-00000000dc02', '00000000-0000-0000-0000-00000000d001', tests.id('thsena'),
     'senanın yanıtı', '00000000-0000-0000-0000-00000000dc01');
  perform tests.check(true, 'answer: sena answers ozan''s comment');
  begin
    insert into public.comments (post_id, user_id, body, parent_id) values
      ('00000000-0000-0000-0000-00000000d001', tests.id('thsena'), 'yanıta yanıt', '00000000-0000-0000-0000-00000000dc02');
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'answer: an answer cannot be answered');
  begin
    insert into public.comments (post_id, user_id, body, parent_id) values
      ('00000000-0000-0000-0000-00000000d002', tests.id('thsena'), 'başka gönderiden', '00000000-0000-0000-0000-00000000dc01');
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'answer: an answer stays under its comment''s post');
  reset role;
  perform tests.check(
    (select count(*) = 1 from public.notifications
     where recipient = tests.id('thozan') and actor = tests.id('thsena') and kind = 'reply'
       and path = '/post/00000000-0000-0000-0000-00000000d001' and body = 'senanın yanıtı'),
    'answer: ozan finds the answer in his notifications');
  -- ozan answering under his own comment tells nobody.
  perform tests.act_as(tests.id('thozan'));
  insert into public.comments (post_id, user_id, body, parent_id) values
    ('00000000-0000-0000-0000-00000000d001', tests.id('thozan'), 'kendime', '00000000-0000-0000-0000-00000000dc01');
  reset role;
  perform tests.check(
    (select count(*) = 1 from public.notifications where recipient = tests.id('thozan') and kind = 'reply'),
    'answer: answering oneself tells nobody');
  delete from public.comments where id = '00000000-0000-0000-0000-00000000dc01';
  perform tests.check(
    not exists (select 1 from public.comments where parent_id = '00000000-0000-0000-0000-00000000dc01'),
    'answer: a deleted comment takes its answers with it');
end $$;
rollback;

-- Liking a comment: one's own like only, once, and not across a block.
begin;
do $$
declare ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'thsena') then return; end if;
  perform tests.act_as(tests.id('thsena'));
  insert into public.comment_likes (comment_id, user_id) values ('00000000-0000-0000-0000-00000000dc01', tests.id('thsena'));
  perform tests.check(
    (select count(*) = 1 from public.comment_likes where comment_id = '00000000-0000-0000-0000-00000000dc01'),
    'like: sena likes ozan''s comment and sees it');
  begin
    insert into public.comment_likes (comment_id, user_id) values ('00000000-0000-0000-0000-00000000dc01', tests.id('thsena'));
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'like: a comment is liked once');
  begin
    insert into public.comment_likes (comment_id, user_id) values ('00000000-0000-0000-0000-00000000dc01', tests.id('thdeniz'));
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'like: nobody likes in someone else''s name');
  delete from public.comment_likes where comment_id = '00000000-0000-0000-0000-00000000dc01';
  perform tests.check(
    not exists (select 1 from public.comment_likes where comment_id = '00000000-0000-0000-0000-00000000dc01'),
    'like: sena takes her like back');
  perform tests.act_as(tests.id('thkaan'));
  begin
    insert into public.comment_likes (comment_id, user_id) values ('00000000-0000-0000-0000-00000000dc01', tests.id('thkaan'));
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'like: kaan cannot like the comment of someone he blocked');
end $$;
rollback;
