-- The pieces of a Supabase project the migrations lean on, for a plain local
-- Postgres: the API roles, auth.users with auth.uid(), storage's buckets and
-- objects, the realtime publication and the migration history. Only enough
-- for the migrations to run and for row level security to be tested; this is
-- not Supabase.

-- Roles belong to the whole server, so they may be there from an earlier run.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin noinherit; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin noinherit bypassrls; end if;
end $$;

-- Supabase has given new functions to the API roles as they are made. Whether
-- this project does or not, the tests take it that it does: a function is
-- closed to signed-out visitors only when it is taken back from `anon` by
-- name, not from `public` alone (see signed_out.test.sql).
alter default privileges in schema public grant execute on functions to anon;

create schema auth;
grant usage on schema auth to anon, authenticated, service_role;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  last_sign_in_at timestamptz,
  email_confirmed_at timestamptz
);

-- The signed-in reader, from the request's claims, as Supabase does it.
create function auth.uid() returns uuid language sql stable as $$
  select nullif(coalesce(current_setting('request.jwt.claim.sub', true),
                         (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')), '')::uuid
$$;
create function auth.role() returns text language sql stable as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'
$$;
grant execute on function auth.uid(), auth.role() to anon, authenticated, service_role;

create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (
  id text primary key,
  name text not null,
  public boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[]
);
-- As in production (read 2026-12-16): owner has no foreign key to
-- auth.users, so owning a file does not keep an account from being deleted.
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets,
  name text,
  owner uuid,
  owner_id text,
  created_at timestamptz default now()
);
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to authenticated, service_role;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;

create publication supabase_realtime;

create schema supabase_migrations;
create table supabase_migrations.schema_migrations (version text primary key, name text);
