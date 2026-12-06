-- Challenge invites. Runs once the draft is applied
-- (20261206030000_challenge_invites.sql).
--
-- oya makes a challenge. oya and pelin are friends, oya and rana are friends;
-- sena only follows oya (not a friend). tuna is a bystander.

do $$
begin
  if to_regclass('public.challenge_invites') is null then
    raise notice 'skip  challenge invites are not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['oya', 'pelin', 'rana', 'sena', 'tuna']) h;
  perform tests.friends(tests.id('oya'), tests.id('pelin'));
  perform tests.friends(tests.id('oya'), tests.id('rana'));
  perform tests.follow(tests.id('sena'), tests.id('oya'));
  insert into public.challenges (id, title, kind, target, starts_on, ends_on, owner) values
    ('00000000-0000-0000-0000-0000000000d1', 'Aralık’ta 4 kitap', 'books', 4, current_date, current_date + 20, tests.id('oya')),
    ('00000000-0000-0000-0000-0000000000d2', 'Geçen ay', 'books', 4, current_date - 40, current_date - 10, tests.id('oya'));
  insert into public.challenge_members (challenge_id, user_id) values
    ('00000000-0000-0000-0000-0000000000d1', tests.id('oya')),
    ('00000000-0000-0000-0000-0000000000d2', tests.id('oya'));
end;
$$;

-- oya asks pelin, rana, sena and tuna: only the friends get an invite.
do $$
declare asked int;
begin
  if not exists (select 1 from tests.ids where handle = 'oya') then return; end if;
  perform tests.act_as(tests.id('oya'));
  asked := public.invite_to_challenge('00000000-0000-0000-0000-0000000000d1',
    array[tests.id('pelin'), tests.id('rana'), tests.id('sena'), tests.id('tuna'), tests.id('pelin')]);
  perform tests.check(asked = 2, 'only friends are asked, once each (asked ' || asked || ')');
  asked := public.invite_to_challenge('00000000-0000-0000-0000-0000000000d1', array[tests.id('pelin')]);
  perform tests.check(asked = 0, 'asking again does nothing');
  perform tests.check((select count(*) from public.challenge_invites) = 2, 'oya sees both invites as a member');
  execute 'reset role';
end $$;

-- Writing an invite directly is refused.
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'oya') then return; end if;
  perform tests.act_as(tests.id('oya'));
  begin
    insert into public.challenge_invites (challenge_id, invitee, inviter)
    values ('00000000-0000-0000-0000-0000000000d1', tests.id('tuna'), tests.id('oya'));
    perform tests.check(false, 'a direct insert is refused');
  exception when insufficient_privilege then
    perform tests.check(true, 'a direct insert is refused');
  end;
end $$;
rollback;

-- Someone not in the challenge cannot ask anyone; nor into an ended one.
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'oya') then return; end if;
  perform tests.act_as(tests.id('pelin'));
  begin
    perform public.invite_to_challenge('00000000-0000-0000-0000-0000000000d1', array[tests.id('oya')]);
    perform tests.check(false, 'a non-member cannot invite');
  exception when insufficient_privilege then
    perform tests.check(true, 'a non-member cannot invite');
  end;
  perform tests.act_as(tests.id('oya'));
  begin
    perform public.invite_to_challenge('00000000-0000-0000-0000-0000000000d2', array[tests.id('pelin')]);
    perform tests.check(false, 'no invites into an ended challenge');
  exception when raise_exception then
    perform tests.check(true, 'no invites into an ended challenge');
  end;
end $$;
rollback;

-- What each reader sees.
begin;
do $$ begin
  if not exists (select 1 from tests.ids where handle = 'oya') then return; end if;
  perform tests.act_as(tests.id('pelin'));
  perform tests.check((select count(*) from public.challenge_invites) = 1, 'pelin sees only their own invite');
  perform tests.check((select title from public.my_challenge_invites()) = 'Aralık’ta 4 kitap', 'pelin sees what they are asked into');
  perform tests.check((select inviter_handle from public.my_challenge_invites()) = 'oya', 'and who asked');
  perform tests.check(not exists (select 1 from public.challenges), 'pelin cannot read the challenge before joining');
  perform tests.act_as(tests.id('tuna'));
  perform tests.check(not exists (select 1 from public.challenge_invites), 'tuna sees no invites');
  perform tests.check(not exists (select 1 from public.my_challenge_invites()), 'tuna has none of their own');
end $$;
rollback;

-- pelin says yes; rana lets it go.
do $$
declare joined uuid;
begin
  if not exists (select 1 from tests.ids where handle = 'oya') then return; end if;
  perform tests.act_as(tests.id('pelin'));
  joined := public.accept_challenge_invite('00000000-0000-0000-0000-0000000000d1');
  perform tests.check(joined = '00000000-0000-0000-0000-0000000000d1', 'pelin joins by the invite');
  perform tests.check(exists (select 1 from public.challenges), 'pelin now reads the challenge');
  perform tests.check(not exists (select 1 from public.my_challenge_invites()), 'the invite is gone');
  begin
    perform public.accept_challenge_invite('00000000-0000-0000-0000-0000000000d1');
    perform tests.check(false, 'a used invite cannot be used again');
  exception when no_data_found then
    perform tests.check(true, 'a used invite cannot be used again');
  end;
  perform tests.act_as(tests.id('rana'));
  delete from public.challenge_invites where challenge_id = '00000000-0000-0000-0000-0000000000d1';
  perform tests.check(not exists (select 1 from public.my_challenge_invites()), 'rana declines');
  perform tests.check(not exists (select 1 from public.challenge_members where user_id = tests.id('rana')), 'and is not in');
  execute 'reset role';
end $$;

-- A member who was not the inviter cannot clear someone else's invite;
-- joining with the code clears it.
do $$
declare code text;
begin
  if not exists (select 1 from tests.ids where handle = 'oya') then return; end if;
  perform tests.act_as(tests.id('oya'));
  perform public.invite_to_challenge('00000000-0000-0000-0000-0000000000d1', array[tests.id('rana')]);
  perform tests.act_as(tests.id('pelin'));
  delete from public.challenge_invites where invitee = tests.id('rana');
  execute 'reset role';
  perform tests.check(exists (select 1 from public.challenge_invites where invitee = tests.id('rana')), 'pelin cannot withdraw oya''s invite');
  code := (select invite_code from public.challenges where id = '00000000-0000-0000-0000-0000000000d1');
  perform tests.act_as(tests.id('rana'));
  perform public.join_challenge(code);
  execute 'reset role';
  perform tests.check(not exists (select 1 from public.challenge_invites where invitee = tests.id('rana')), 'joining by code clears the invite');
end $$;
