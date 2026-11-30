-- New Supabase projects no longer grant the API roles access to tables by
-- default. Signed-in readers get table access here; what they may actually
-- see and change is still decided row by row by the policies in the first
-- migration. Signed-out visitors get nothing but the username check.

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Tables added later get the same.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant usage, select on sequences to authenticated;
