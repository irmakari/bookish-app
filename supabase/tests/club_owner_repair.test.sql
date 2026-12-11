-- The one-off club owner repair (supabase/migrations/20261212005000_kulup_sahibi_onarimi.sql),
-- tried on clubs whose `owner` was changed before the column was closed.
-- The repair is run again here, inside a transaction that is rolled back.

begin;
do $$
begin
  insert into tests.ids select h, tests.reader(h) from unnest(array['onr.sahip', 'onr.kurban', 'onr.ikinci']) h;
  insert into public.clubs (id, name, owner, invite_code) values
    -- The owner handed `owner` to a bystander to fill their quota.
    ('00000000-0000-0000-0000-0000000f0001', 'Değiştirilmiş', tests.id('onr.kurban'), 'ONR0001A'),
    -- As it should be.
    ('00000000-0000-0000-0000-0000000f0002', 'Doğru', tests.id('onr.sahip'), 'ONR0002B'),
    -- Two owner rows: not clear who owns it, left alone.
    ('00000000-0000-0000-0000-0000000f0003', 'Belirsiz', tests.id('onr.kurban'), 'ONR0003C');
  insert into public.club_members (club_id, user_id, role) values
    ('00000000-0000-0000-0000-0000000f0001', tests.id('onr.sahip'), 'owner'),
    ('00000000-0000-0000-0000-0000000f0001', tests.id('onr.kurban'), 'member'),
    ('00000000-0000-0000-0000-0000000f0002', tests.id('onr.sahip'), 'owner'),
    ('00000000-0000-0000-0000-0000000f0003', tests.id('onr.sahip'), 'owner'),
    ('00000000-0000-0000-0000-0000000f0003', tests.id('onr.ikinci'), 'owner');
end;
$$;

\i supabase/migrations/20261212005000_kulup_sahibi_onarimi.sql

do $$ begin
  perform tests.check((select owner from public.clubs where id = '00000000-0000-0000-0000-0000000f0001') = tests.id('onr.sahip'),
    'owner repair: a changed owner goes back to the owner member');
  perform tests.check((select owner from public.clubs where id = '00000000-0000-0000-0000-0000000f0002') = tests.id('onr.sahip'),
    'owner repair: a right owner stays');
  perform tests.check((select owner from public.clubs where id = '00000000-0000-0000-0000-0000000f0003') = tests.id('onr.kurban'),
    'owner repair: a club with two owner rows is left alone');
  perform tests.check(
    (select count(*) from public.club_members where club_id in
      ('00000000-0000-0000-0000-0000000f0001', '00000000-0000-0000-0000-0000000f0002', '00000000-0000-0000-0000-0000000f0003')) = 5,
    'owner repair: no member row is touched');
end $$;

\i supabase/migrations/20261212005000_kulup_sahibi_onarimi.sql

do $$ begin
  perform tests.check((select owner from public.clubs where id = '00000000-0000-0000-0000-0000000f0001') = tests.id('onr.sahip'),
    'owner repair: running it twice changes nothing more');
end $$;
rollback;
