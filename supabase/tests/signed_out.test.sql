-- What a signed-out visitor may do: nothing but ask whether a username is
-- free, at sign-up.
--
-- The app leans on this. When a reader's session has run out and cannot be
-- renewed just then, their requests reach the server as a signed-out
-- visitor's. Each is refused, the app takes that as a read or a save that
-- failed, and what the phone has kept stays as it is. A table a visitor may
-- read answers with no rows instead, which the app would take for an empty
-- shelf and keep over the reader's own.
--
-- A table is closed to visitors until it is granted to them; a function is
-- open until it is taken back from them by name (`from public, anon`), so a
-- new one that forgets to is caught here.

do $$
declare
  open_tables text;
  open_functions text;
  refused boolean;
begin
  select string_agg(c.relname || ' (' || p.what || ')', ', ' order by c.relname)
  into open_tables
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  cross join lateral (
    select string_agg(lower(privilege), ' ') as what
    from unnest(array['SELECT', 'INSERT', 'UPDATE', 'DELETE']) privilege
    where has_table_privilege('anon', c.oid, privilege)
  ) p
  where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') and p.what is not null;
  perform tests.check(
    open_tables is null,
    'a signed-out visitor reads and writes no table' || coalesce(', but: ' || open_tables, '')
  );

  -- Trigger functions cannot be called from outside, whoever may run them.
  select string_agg(p.oid::regprocedure::text, ', ' order by p.proname)
  into open_functions
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prorettype <> 'trigger'::regtype
    and has_function_privilege('anon', p.oid, 'EXECUTE');
  perform tests.check(
    open_functions = 'username_available(text)',
    'and runs nothing but the username check' ||
      case when open_functions = 'username_available(text)' then '' else ', but: ' || coalesce(open_functions, 'nothing') end
  );

  -- And what the app sees: a refusal, not an empty answer.
  execute 'set local role anon';
  begin
    perform 1 from public.user_books limit 1;
    refused := false;
  exception when insufficient_privilege then
    refused := true;
  end;
  execute 'reset role';
  perform tests.check(refused, 'their read of a shelf is refused, not answered with no books');
end;
$$;
