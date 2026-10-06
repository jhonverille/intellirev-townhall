-- "Heads can manage members" was FOR ALL with a USING clause that selected from
-- department_members — from inside a policy ON department_members. Evaluating the policy
-- re-triggered the policy, so every query against the table failed with
-- 42P17 "infinite recursion detected in policy for relation department_members".
--
-- A SECURITY DEFINER function runs its body as the owner with RLS bypassed, so the head check
-- no longer re-enters the policy. This is the standard fix for self-referential RLS.

create or replace function public.is_department_head(p_department_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from department_members
    where department_id = p_department_id
      and user_id = auth.uid()
      and role = 'head'
      and status = 'accepted'
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "Heads can manage members" on public.department_members;

-- Scoped to the commands it actually needs. SELECT is already covered by the separate
-- "Anyone can view members" policy, so including it here only added recursion risk.
create policy "Heads can manage members"
  on public.department_members
  for update
  using (public.is_department_head(department_id) or public.is_admin());

create policy "Heads can remove members"
  on public.department_members
  for delete
  using (public.is_department_head(department_id) or public.is_admin());;
