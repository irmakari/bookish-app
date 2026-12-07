-- The feed: posts, likes, comments, hiding and following. Each reader
-- writes only as themselves and removes only what is theirs.
--
-- ayse and berk post; cansu is a reader passing by.

do $$
begin
  insert into tests.ids select h, tests.reader(h) from unnest(array['ayse', 'berk', 'cansu']) h;
  insert into public.books (id, title, pages) values ('f1', 'Akış Kitabı', 200) on conflict do nothing;
  insert into public.posts (id, user_id, kind, book_id, page, body) values
    ('00000000-0000-0000-0000-00000000f001', tests.id('ayse'), 'quote', 'f1', 12, 'ayşenin alıntısı'),
    ('00000000-0000-0000-0000-00000000f002', tests.id('berk'), 'update', 'f1', 40, 'berkin notu');
  insert into public.comments (id, post_id, user_id, body) values
    ('00000000-0000-0000-0000-00000000fc01', '00000000-0000-0000-0000-00000000f001', tests.id('berk'), 'berkin yorumu');
  insert into public.post_likes (post_id, user_id) values
    ('00000000-0000-0000-0000-00000000f001', tests.id('berk'));
end;
$$;

-- Posts
begin;
do $$
declare ok boolean;
begin
  perform tests.act_as(tests.id('cansu'));
  perform tests.check((select count(*) from public.posts where book_id = 'f1') = 2, 'posts: a signed-in reader sees everyone''s posts');
  insert into public.posts (user_id, kind, book_id, body) values (tests.id('cansu'), 'update', 'f1', 'cansu yazdı');
  perform tests.check(true, 'posts: cansu posts as herself');
  begin
    insert into public.posts (user_id, kind, book_id, body) values (tests.id('ayse'), 'update', 'f1', 'sahte');
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'posts: cansu cannot post as ayşe');
  delete from public.posts where id = '00000000-0000-0000-0000-00000000f001';
  update public.posts set body = 'değişti' where id = '00000000-0000-0000-0000-00000000f001';
  perform tests.check(
    (select body from public.posts where id = '00000000-0000-0000-0000-00000000f001') = 'ayşenin alıntısı',
    'posts: cansu can neither delete nor change ayşe''s post');
end $$;
rollback;

begin;
do $$ begin
  perform tests.act_as(tests.id('ayse'));
  delete from public.posts where id = '00000000-0000-0000-0000-00000000f001';
  perform tests.check(not exists (select 1 from public.posts where id = '00000000-0000-0000-0000-00000000f001'), 'posts: ayşe deletes her own post');
  execute 'reset role';
  perform tests.check(not exists (select 1 from public.comments where post_id = '00000000-0000-0000-0000-00000000f001'), 'posts: its comments go with it');
  perform tests.check(not exists (select 1 from public.post_likes where post_id = '00000000-0000-0000-0000-00000000f001'), 'posts: and its likes');
end $$;
rollback;

-- Likes
begin;
do $$
declare ok boolean;
begin
  perform tests.act_as(tests.id('cansu'));
  insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-00000000f001', tests.id('cansu'));
  perform tests.check((select count(*) from public.post_likes where post_id = '00000000-0000-0000-0000-00000000f001') = 2, 'likes: cansu likes ayşe''s post');
  begin
    insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-00000000f001', tests.id('cansu'));
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'likes: the same reader cannot like twice');
  begin
    insert into public.post_likes (post_id, user_id) values ('00000000-0000-0000-0000-00000000f002', tests.id('ayse'));
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'likes: cansu cannot like in ayşe''s name');
  delete from public.post_likes where user_id = tests.id('berk');
  perform tests.check(exists (select 1 from public.post_likes where user_id = tests.id('berk')), 'likes: cansu cannot take back berk''s like');
  delete from public.post_likes where user_id = tests.id('cansu');
  perform tests.check(not exists (select 1 from public.post_likes where user_id = tests.id('cansu')), 'likes: cansu takes back her own');
end $$;
rollback;

-- Comments
begin;
do $$
declare ok boolean;
begin
  perform tests.act_as(tests.id('cansu'));
  insert into public.comments (post_id, user_id, body) values ('00000000-0000-0000-0000-00000000f001', tests.id('cansu'), 'cansunun yorumu');
  perform tests.check(true, 'comments: cansu comments');
  begin
    insert into public.comments (post_id, user_id, body) values ('00000000-0000-0000-0000-00000000f001', tests.id('cansu'), '');
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'comments: an empty comment is refused');
  begin
    insert into public.comments (post_id, user_id, body) values ('00000000-0000-0000-0000-00000000f001', tests.id('cansu'), repeat('a', 501));
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'comments: one over 500 characters is refused');
  begin
    insert into public.comments (post_id, user_id, body) values ('00000000-0000-0000-0000-00000000f001', tests.id('berk'), 'sahte');
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'comments: cansu cannot comment as berk');
  delete from public.comments where id = '00000000-0000-0000-0000-00000000fc01';
  perform tests.check(exists (select 1 from public.comments where id = '00000000-0000-0000-0000-00000000fc01'), 'comments: cansu cannot delete berk''s comment');
end $$;
rollback;

begin;
do $$ begin
  perform tests.act_as(tests.id('berk'));
  delete from public.comments where id = '00000000-0000-0000-0000-00000000fc01';
  perform tests.check(not exists (select 1 from public.comments where id = '00000000-0000-0000-0000-00000000fc01'), 'comments: berk deletes his own comment');
end $$;
rollback;

-- Hiding a post
begin;
do $$
declare ok boolean;
begin
  perform tests.act_as(tests.id('cansu'));
  insert into public.hidden_posts (user_id, post_id) values (tests.id('cansu'), '00000000-0000-0000-0000-00000000f002');
  perform tests.check((select count(*) from public.hidden_posts) = 1, 'hidden: cansu hides berk''s post and sees that she did');
  begin
    insert into public.hidden_posts (user_id, post_id) values (tests.id('ayse'), '00000000-0000-0000-0000-00000000f002');
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'hidden: cansu cannot hide a post from ayşe''s feed');
  perform tests.act_as(tests.id('berk'));
  perform tests.check((select count(*) from public.hidden_posts) = 0, 'hidden: berk does not learn that cansu hid his post');
  perform tests.check(exists (select 1 from public.posts where id = '00000000-0000-0000-0000-00000000f002'), 'hidden: the post itself stays');
end $$;
rollback;

-- Following
begin;
do $$
declare ok boolean;
begin
  perform tests.act_as(tests.id('cansu'));
  insert into public.follows (follower, followee) values (tests.id('cansu'), tests.id('ayse'));
  perform tests.check(true, 'follows: cansu follows ayşe');
  begin
    insert into public.follows (follower, followee) values (tests.id('ayse'), tests.id('berk'));
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'follows: cansu cannot make ayşe follow berk');
  begin
    insert into public.follows (follower, followee) values (tests.id('cansu'), tests.id('cansu'));
    ok := false;
  exception when others then ok := true;
  end;
  perform tests.check(ok, 'follows: nobody follows themselves');
  delete from public.follows where follower = tests.id('cansu');
  perform tests.check(not exists (select 1 from public.follows where follower = tests.id('cansu')), 'follows: cansu unfollows');
end $$;
rollback;
