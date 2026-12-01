-- The server functions (sign-in, delete-account) run as the service role,
-- which new projects no longer give table access by default either. It
-- bypasses row level security, but still needs the grants to reach a table.
-- The app never holds this role.

grant usage on schema public to service_role;

grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to service_role;
