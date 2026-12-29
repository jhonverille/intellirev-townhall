-- Turns on Row Level Security for every table made in public from now on.
--
-- New tables are readable and writable by every signed-in account by default, including accounts
-- an admin has not approved yet. With RLS on and no policy, the API gives them nothing, so a
-- table whose author forgot the policies stays shut instead of open.
--
-- Existing tables are not touched. Safe to run more than once. Follows Supabase's own example:
-- https://supabase.com/docs/guides/database/postgres/event-triggers

create or replace function public.rls_auto_enable()
returns event_trigger
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $$
declare
  cmd record;
begin
  for cmd in
    select * from pg_event_trigger_ddl_commands()
    where command_tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      and object_type in ('table', 'partitioned table')
      and schema_name = 'public'
  loop
    -- An error here also cancels the new table, so it can never be left open.
    execute format('alter table if exists %s enable row level security', cmd.object_identity);
  end loop;
end;
$$;

-- Only the event trigger below runs it.
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

drop event trigger if exists ensure_rls;
create event trigger ensure_rls
  on ddl_command_end
  when tag in ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  execute function public.rls_auto_enable();
