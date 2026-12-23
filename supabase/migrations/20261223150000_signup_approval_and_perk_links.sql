-- Closes two gaps left over from the 2026-12-23 review.
--
--   1. Anyone could sign up and get straight in. Supabase confirms addresses without sending
--      an email on this project, so a rule on the address itself could be faked.
--      New accounts now start inactive until an admin activates them in /admin.
--   2. internal_content.content_url (the link to a paid perk) was readable by every signed-in
--      user. Links now live in perk_links, readable by the perk's current owner and admins.
--
-- Safe to run more than once. supabase/tests/security.sql covers both (E28-E32, H26-H28).

------------------------------------------------------------------------------
-- 1. New accounts wait for an admin. Existing accounts are not changed.
------------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
    language plpgsql security definer
    set search_path to 'public', 'auth'
    as $$
begin
  insert into public.profiles (id, full_name, role, balance, is_active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Employee User'),
    'employee'::user_role,
    1000,
    false
  );
  return new;
exception when others then
  -- Never block signup on a profile error. Without a profile, is_active_user() is false,
  -- so the account still has no access.
  return new;
end;
$$;

-- A profile created any other way must not start active either.
alter table public.profiles alter column is_active set default false;

------------------------------------------------------------------------------
-- 2. Perk links in their own table, so row rules can protect them.
------------------------------------------------------------------------------
create table if not exists public.perk_links (
  content_id uuid primary key references public.internal_content(id) on delete cascade,
  url        text not null
);

alter table public.perk_links enable row level security;
revoke all on public.perk_links from anon, authenticated;
grant select, insert, update, delete on public.perk_links to authenticated;
grant all on public.perk_links to service_role;

-- Ownership is current inventory, not past purchases: selling a perk gives up its link.
drop policy if exists "Owners can view their perk links" on public.perk_links;
create policy "Owners can view their perk links" on public.perk_links
  for select to authenticated
  using (exists (
    select 1 from public.user_inventory i
    where i.content_id = perk_links.content_id and i.user_id = (select auth.uid())
  ));

drop policy if exists "Admins can manage perk links" on public.perk_links;
create policy "Admins can manage perk links" on public.perk_links
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy if exists "Deactivated users have no access" on public.perk_links;
create policy "Deactivated users have no access" on public.perk_links
  as restrictive for all to authenticated
  using ((select public.is_active_user())) with check ((select public.is_active_user()));

-- Move the existing links across, then remove the readable copy.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'internal_content' and column_name = 'content_url'
  ) then
    insert into public.perk_links (content_id, url)
      select id, content_url from public.internal_content where nullif(trim(content_url), '') is not null
      on conflict (content_id) do nothing;
    alter table public.internal_content drop column content_url;
  end if;
end $$;

notify pgrst, 'reload schema';
