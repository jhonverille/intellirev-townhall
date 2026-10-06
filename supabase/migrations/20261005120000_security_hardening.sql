-- Security hardening — fixes from the 2026-10-05 project evaluation.
-- Uses only free-plan features: triggers, RLS policies, and bucket settings.

------------------------------------------------------------------------------
-- 1. profiles: only admins may change role, balance or is_active.
--    The self-update policy lets users PATCH any column of their own row, so
--    without this anyone could grant themselves admin or unlimited coins.
--
--    SECURITY INVOKER on purpose: current_user is then the caller's role.
--    Direct API writes run as authenticated/anon; the coin RPCs
--    (transfer_coins, purchase_*, react_to_post) are SECURITY DEFINER and run
--    as postgres, so their balance updates pass through.
------------------------------------------------------------------------------
create or replace function public.protect_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') and not public.is_admin() then
    if new.role is distinct from old.role
       or new.balance is distinct from old.balance
       or new.is_active is distinct from old.is_active then
      raise exception 'Only admins can change role, balance or active status'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tr_protect_profile_privileged_columns on public.profiles;
create trigger tr_protect_profile_privileged_columns
  before update on public.profiles
  for each row execute function public.protect_profile_privileged_columns();

------------------------------------------------------------------------------
-- 2. Signup always creates an employee. Admins are promoted from /admin.
--    Previously raw_user_meta_data->>'role' = 'admin' (client-controlled)
--    created an admin account.
------------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profiles (id, full_name, role, balance)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Employee User'),
    'employee'::user_role,
    1000
  );
  return new;
exception when others then
  -- Unchanged from the original: never block signup on a profile error.
  return new;
end;
$$;

------------------------------------------------------------------------------
-- 3. marketplace_items: writes only through list_inventory_item and
--    purchase_marketplace_item. The old FOR ALL policy let sellers insert
--    listings with no backing item, change the price under a buyer, or flip
--    a sold listing back to available.
------------------------------------------------------------------------------
drop policy if exists "Users can manage their own marketplace items" on public.marketplace_items;

drop policy if exists "Users can view their own listings and purchases" on public.marketplace_items;
create policy "Users can view their own listings and purchases"
  on public.marketplace_items for select to authenticated
  using (seller_id = (select auth.uid()) or buyer_id = (select auth.uid()));

------------------------------------------------------------------------------
-- 4. notifications: every legitimate insert happens inside a SECURITY DEFINER
--    trigger or RPC, so clients need no INSERT policy. The old one let any user
--    send any notification to anyone.
------------------------------------------------------------------------------
drop policy if exists "Authenticated users can insert notifications" on public.notifications;

------------------------------------------------------------------------------
-- 5. profiles are visible to signed-in users only (was readable with just
--    the public anon key, i.e. by anyone on the internet).
------------------------------------------------------------------------------
drop policy if exists "Public profiles are viewable by everyone." on public.profiles;

drop policy if exists "Signed-in users can view profiles" on public.profiles;
create policy "Signed-in users can view profiles"
  on public.profiles for select to authenticated
  using (true);

------------------------------------------------------------------------------
-- 6. Storage: users write only inside their own "<uid>/" folder, which is the
--    path the app already uses for avatars and post images. Previously any
--    signed-in user could overwrite anyone's avatar.
------------------------------------------------------------------------------
drop policy if exists "Authenticated users can upload 1oj01fe_0" on storage.objects;
drop policy if exists "Authenticated users can upload 1oj01fe_1" on storage.objects;
drop policy if exists "Authenticated users can upload" on storage.objects;

drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can replace their own avatar" on storage.objects;
create policy "Users can replace their own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Users can upload their own post images" on storage.objects;
create policy "Users can upload their own post images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'post_images' and (storage.foldername(name))[1] = (select auth.uid())::text);

------------------------------------------------------------------------------
-- 7. Bucket limits: images only (no SVG/HTML), capped size. Well under the
--    free plan's 50 MB per-file ceiling.
------------------------------------------------------------------------------
update storage.buckets
   set file_size_limit = 2097152,  -- 2 MB
       allowed_mime_types = array['image/png', 'image/jpeg', 'image/gif', 'image/webp']
 where id = 'avatars';

update storage.buckets
   set file_size_limit = 10485760, -- 10 MB
       allowed_mime_types = array['image/png', 'image/jpeg', 'image/gif', 'image/webp']
 where id = 'post_images';

------------------------------------------------------------------------------
-- 8. Deactivation takes effect: mirror profiles.is_active (what /admin writes)
--    into auth app_metadata (what middleware.ts checks via auth.getUser() on
--    every request). Previously the two never met, so deactivated users kept
--    full access.
------------------------------------------------------------------------------
create or replace function public.sync_is_active_to_auth()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
                             || jsonb_build_object('is_active', new.is_active)
   where id = new.id;
  return new;
end;
$$;

drop trigger if exists tr_sync_is_active_to_auth on public.profiles;
create trigger tr_sync_is_active_to_auth
  after update of is_active on public.profiles
  for each row
  when (old.is_active is distinct from new.is_active)
  execute function public.sync_is_active_to_auth();

-- Backfill accounts deactivated before this trigger existed.
update auth.users u
   set raw_app_meta_data = coalesce(u.raw_app_meta_data, '{}'::jsonb)
                           || jsonb_build_object('is_active', false)
  from public.profiles p
 where p.id = u.id
   and p.is_active = false;
