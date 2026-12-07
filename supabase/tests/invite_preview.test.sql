-- Invite preview. Runs once the draft is applied (docs/taslak/davet_onizleme.sql,
-- to become 20261207000000_invite_preview.sql).
--
-- ilkay makes a challenge and asks her friends dorukhan and yasemin. koray is a
-- bystander. An open invite shows the members' numbers; a stranger, and an
-- invite let go, show nothing.

do $$
begin
  if to_regprocedure('private.is_challenge_invitee(uuid)') is null then
    raise notice 'skip  invite preview is not applied';
    return;
  end if;
  insert into tests.ids select h, tests.reader(h) from unnest(array['ilkay', 'dorukhan', 'yasemin', 'koray']) h;
  perform tests.friends(tests.id('ilkay'), tests.id('dorukhan'));
  perform tests.friends(tests.id('ilkay'), tests.id('yasemin'));
  insert into public.challenges (id, title, kind, target, starts_on, ends_on, owner) values
    ('00000000-0000-0000-0000-0000000000e1', 'Aralık’ta 400 sayfa', 'pages', 400, current_date, current_date + 20, tests.id('ilkay'));
  insert into public.challenge_members (challenge_id, user_id) values
    ('00000000-0000-0000-0000-0000000000e1', tests.id('ilkay'));
  perform tests.act_as(tests.id('ilkay'));
  perform public.invite_to_challenge('00000000-0000-0000-0000-0000000000e1', array[tests.id('dorukhan'), tests.id('yasemin')]);
  execute 'reset role';
end;
$$;

-- dorukhan, asked in, sees ilkay's number before saying yes.
do $$
begin
  if not exists (select 1 from tests.ids where handle = 'ilkay') then return; end if;
  perform tests.act_as(tests.id('dorukhan'));
  perform tests.check(
    (select count(*) from public.challenge_progress('00000000-0000-0000-0000-0000000000e1')) = 1,
    'an invitee sees the members'' numbers');
  perform tests.check(
    (select user_id from public.challenge_progress('00000000-0000-0000-0000-0000000000e1')) = tests.id('ilkay'),
    'the number is ilkay''s');
  perform tests.check(
    not exists (select 1 from public.challenges where id = '00000000-0000-0000-0000-0000000000e1'),
    'the challenge row (and its invite code) stays members-only');
  execute 'reset role';
end $$;

-- koray, not asked, sees nothing.
do $$
begin
  if not exists (select 1 from tests.ids where handle = 'ilkay') then return; end if;
  perform tests.act_as(tests.id('koray'));
  perform tests.check(
    (select count(*) from public.challenge_progress('00000000-0000-0000-0000-0000000000e1')) = 0,
    'a reader who was not asked sees no numbers');
  execute 'reset role';
end $$;

-- dorukhan lets the invite go: the preview goes with it.
do $$
begin
  if not exists (select 1 from tests.ids where handle = 'ilkay') then return; end if;
  perform tests.act_as(tests.id('dorukhan'));
  delete from public.challenge_invites where challenge_id = '00000000-0000-0000-0000-0000000000e1';
  perform tests.check(
    (select count(*) from public.challenge_progress('00000000-0000-0000-0000-0000000000e1')) = 0,
    'a declined invite shows nothing');
  execute 'reset role';
end $$;

-- yasemin says yes: she sees everyone, now as a member.
do $$
begin
  if not exists (select 1 from tests.ids where handle = 'ilkay') then return; end if;
  perform tests.act_as(tests.id('yasemin'));
  perform public.accept_challenge_invite('00000000-0000-0000-0000-0000000000e1');
  perform tests.check(
    (select count(*) from public.challenge_progress('00000000-0000-0000-0000-0000000000e1')) = 2,
    'after joining, both members'' numbers');
  perform tests.check(
    not exists (select 1 from public.challenge_invites where challenge_id = '00000000-0000-0000-0000-0000000000e1' and invitee = tests.id('yasemin')),
    'joining cleared the invite');
  execute 'reset role';
end $$;
