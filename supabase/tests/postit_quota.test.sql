-- Post-it kotası ve yerinde düzenleme. Runs once docs/taslak/postit_kotasi.sql
-- is applied.
--
-- yasemin leaves post-its on her friend kerem's books; lale is nobody's friend.
-- deniz, mert and ece are more of yasemin's friends, for the daily limit.

do $$
begin
  if to_regprocedure('public.leave_postit(uuid, uuid, text, text, text)') is null then
    raise notice 'skip  post-it kotası is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['pq_yasemin', 'pq_kerem', 'pq_lale']) h;
  perform tests.friends(tests.id('pq_yasemin'), tests.id('pq_kerem'));
  insert into public.books (id, title, pages) select 'pk' || n, 'Kitap ' || n, 100 from generate_series(1, 32) n;
  insert into public.user_books (user_id, book_id, status) select tests.id('pq_kerem'), 'pk' || n, 'read' from generate_series(1, 32) n;
end;
$$;

-- Leaving and editing
begin;
do $$
declare first uuid; again uuid; ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'pq_yasemin') then return; end if;
  perform tests.act_as(tests.id('pq_yasemin'));

  first := public.leave_postit(gen_random_uuid(), tests.id('pq_kerem'), 'pk1', 'ilk hali', '#F7DC7C');
  perform tests.check((select body from public.postits where id = first) = 'ilk hali', 'yasemin leaves a post-it');

  again := public.leave_postit(gen_random_uuid(), tests.id('pq_kerem'), 'pk1', 'düzeltilmiş', '#A9D3E8');
  perform tests.check(again = first, 'editing keeps the same post-it');
  perform tests.check((select body || color from public.postits where id = first) = 'düzeltilmiş#A9D3E8', 'with the new words and colour');
  perform tests.check((select count(*) from public.postits where book_id = 'pk1') = 1, 'still one post-it on the book');

  execute 'reset role';
  perform tests.check((select count(*) from private.postit_sends where from_user = tests.id('pq_yasemin')) = 1, 'the edit is not counted as a send');

  perform tests.act_as(tests.id('pq_yasemin'));
  begin
    update public.postits set to_user = tests.id('pq_lale') where id = first; ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'a post-it cannot be moved to someone else');

  perform tests.act_as(tests.id('pq_kerem'));
  update public.postits set body = 'kerem yazdı' where id = first;
  perform tests.act_as(tests.id('pq_yasemin'));
  perform tests.check((select body from public.postits where id = first) = 'düzeltilmiş', 'kerem cannot change what yasemin wrote');

  perform tests.act_as(tests.id('pq_lale'));
  begin
    perform public.leave_postit(gen_random_uuid(), tests.id('pq_kerem'), 'pk2', 'selam', '#F7DC7C'); ok := false;
  exception when insufficient_privilege then ok := true; end;
  perform tests.check(ok, 'not a friend, no post-it');
end $$;
rollback;

-- The daily limit: 10 a day, 3 a day to the same friend. Runs once
-- docs/taslak/postit_limiti.sql is applied.
begin;
do $$
declare kept uuid; ok boolean;
begin
  if not exists (select 1 from tests.ids where handle = 'pq_yasemin') then return; end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'private' and table_name = 'postit_sends' and column_name = 'to_user') then
    raise notice 'skip  post-it limiti is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['pq_deniz', 'pq_mert', 'pq_ece']) h;
  perform tests.friends(tests.id('pq_yasemin'), tests.id(h)) from unnest(array['pq_deniz', 'pq_mert', 'pq_ece']) h;
  insert into public.user_books (user_id, book_id, status)
  select tests.id(h), 'pk' || n, 'read' from unnest(array['pq_deniz', 'pq_mert', 'pq_ece']) h, generate_series(1, 5) n;

  perform tests.act_as(tests.id('pq_yasemin'));
  for n in 1..3 loop
    perform public.leave_postit(gen_random_uuid(), tests.id('pq_kerem'), 'pk' || n, 'not ' || n, '#F7DC7C');
  end loop;
  begin
    perform public.leave_postit(gen_random_uuid(), tests.id('pq_kerem'), 'pk4', 'fazla', '#F7DC7C'); ok := false;
  exception when raise_exception then ok := sqlerrm = 'Too many post-its to this reader today'; end;
  perform tests.check(ok, 'the 4th post-it of the day to kerem is refused');

  kept := public.leave_postit(gen_random_uuid(), tests.id('pq_kerem'), 'pk2', 'düzeltme', '#F4B6C2');
  perform tests.check((select body from public.postits where id = kept) = 'düzeltme', 'an edit to kerem still works');

  for n in 1..3 loop
    perform public.leave_postit(gen_random_uuid(), tests.id('pq_deniz'), 'pk' || n, 'not ' || n, '#F7DC7C');
    perform public.leave_postit(gen_random_uuid(), tests.id('pq_mert'), 'pk' || n, 'not ' || n, '#F7DC7C');
  end loop;
  perform public.leave_postit(gen_random_uuid(), tests.id('pq_ece'), 'pk1', 'onuncu', '#F7DC7C');
  perform tests.check(true, 'ten post-its to four friends');
  begin
    perform public.leave_postit(gen_random_uuid(), tests.id('pq_ece'), 'pk2', 'on birinci', '#F7DC7C'); ok := false;
  exception when raise_exception then ok := sqlerrm = 'Too many post-its today'; end;
  perform tests.check(ok, 'the 11th post-it of the day is refused, even to a new friend');

  kept := public.leave_postit(gen_random_uuid(), tests.id('pq_ece'), 'pk1', 'sınırda düzeltme', '#F4B6C2');
  perform tests.check((select body from public.postits where id = kept) = 'sınırda düzeltme', 'an edit still works at the limit');

  perform tests.act_as(tests.id('pq_kerem'));
  delete from public.postits where from_user = tests.id('pq_yasemin');
  perform tests.act_as(tests.id('pq_yasemin'));
  begin
    perform public.leave_postit(gen_random_uuid(), tests.id('pq_kerem'), 'pk4', 'yine', '#F7DC7C'); ok := false;
  exception when raise_exception then ok := true; end;
  perform tests.check(ok, 'kerem deleting post-its does not give yasemin her quota back');

  execute 'reset role';
  update private.postit_sends set sent_at = now() - interval '25 hours' where from_user = tests.id('pq_yasemin');
  perform tests.act_as(tests.id('pq_yasemin'));
  perform public.leave_postit(gen_random_uuid(), tests.id('pq_kerem'), 'pk4', 'ertesi gün', '#F7DC7C');
  perform tests.check(true, 'a day later she can leave post-its again');
  execute 'reset role';
  perform tests.check((select count(*) from private.postit_sends where from_user = tests.id('pq_yasemin')) = 1, 'and the old sends are cleared');
  perform tests.check((select to_user from private.postit_sends where from_user = tests.id('pq_yasemin')) = tests.id('pq_kerem'),
    'the send remembers who it went to');
end $$;
rollback;
