-- Test helpers, loaded after the migrations. Tests act as a reader with
-- tests.act_as(<id>) and go back to the superuser with tests.reset().
create schema tests;

-- Readers are created through auth.users, so the sign-up trigger makes their profile.
create function tests.reader(handle text) returns uuid language plpgsql as $$
declare id uuid;
begin
  insert into auth.users (email, raw_user_meta_data)
  values (handle || '@test.local', jsonb_build_object('username', handle, 'display_name', handle))
  returning auth.users.id into id;
  return id;
end;
$$;

create function tests.follow(a uuid, b uuid) returns void language sql as $$
  insert into public.follows (follower, followee) values (a, b) on conflict do nothing;
$$;

create function tests.friends(a uuid, b uuid) returns void language sql as $$
  select tests.follow(a, b); select tests.follow(b, a);
$$;

create function tests.check(ok boolean, what text) returns void language plpgsql as $$
begin
  if ok then raise notice 'ok    %', what;
  else raise warning 'FAIL  %', what;
       insert into tests.failures values (what);
  end if;
end;
$$;
create table tests.failures (what text);
grant usage on schema tests to authenticated, anon, service_role;
grant execute on all functions in schema tests to authenticated, anon, service_role;
grant insert on tests.failures to authenticated, anon, service_role;

-- Act as a signed-in reader for the rest of the transaction.
create function tests.act_as(reader uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', reader, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end;
$$;

-- Readers and their ids by handle, set up by each test file.
create table tests.ids (handle text primary key, id uuid not null);
grant select on tests.ids to authenticated, anon, service_role;
create function tests.id(h text) returns uuid language sql stable as $$ select id from tests.ids where handle = h $$;
