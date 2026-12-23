-- Closes the access holes reproduced in the 2026-12-23 review.
--
--   1. Badges could be added, edited and deleted without logging in, through a view.
--   2. Deactivated users (and admins) kept full access through the API.
--   3. Posts, comments, perk links and more were readable without logging in.
--   4. A join request could carry role = 'head'; connections could be created as
--      already accepted; both could be re-pointed at other people afterwards.
--   5. Moving a like between posts corrupted other people's like counts.
--
-- Safe to run more than once. supabase/tests/security.sql replays each hole.

------------------------------------------------------------------------------
-- 1. active_user_badges: a plain view runs with its owner's rights, so writes
--    through it skipped the RLS on user_badges.
------------------------------------------------------------------------------
alter view public.active_user_badges set (security_invoker = true);
revoke all on public.active_user_badges from anon, authenticated;
grant select on public.active_user_badges to authenticated;

------------------------------------------------------------------------------
-- 2. Nothing in public is for logged-out visitors: /login and /reset-password
--    only call the auth API. New tables no longer get anon access by default.
------------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;

alter policy "Anyone can view badge grants"                on public.user_badges       to authenticated;
alter policy "Anyone can view badges"                      on public.badges            to authenticated;
alter policy "Anyone can view comments"                    on public.post_comments     to authenticated;
alter policy "Anyone can view internal content"            on public.internal_content  to authenticated;
alter policy "Anyone can view likes"                       on public.post_likes        to authenticated;
alter policy "Anyone can view post reactions"              on public.post_reactions    to authenticated;
alter policy "Anyone can view posts"                       on public.posts             to authenticated;
alter policy "Anyone can view share counts"                on public.post_shares       to authenticated;
alter policy "Anyone can view available marketplace items" on public.marketplace_items to authenticated;
alter policy "Inventory is viewable by everyone"           on public.user_inventory    to authenticated;
alter policy "Public can view comment likes"               on public.comment_likes     to authenticated;

-- Stops logged-out visitors listing every uploaded file. Images still load by
-- URL, because the bucket itself is public.
alter policy "Public Access" on storage.objects to authenticated;

------------------------------------------------------------------------------
-- 3. Deactivation applies in the database, not just in the page middleware.
--    is_active is nullable; only an explicit false means deactivated.
------------------------------------------------------------------------------
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from profiles where id = auth.uid() and is_active is distinct from false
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
    select 1 from profiles
    where id = auth.uid() and role = 'admin' and is_active is distinct from false
  );
$$;

-- Same rule as before, through is_admin(). The old version queried profiles from
-- a policy on profiles, which recurses once the policy below is added.
alter policy "Admins can update any profile" on public.profiles using (public.is_admin());

-- A restrictive policy is ANDed with every other policy on the table, so this
-- only ever removes access. The suite fails if a table is missing it.
do $$
declare
  t record;
begin
  for t in
    select c.relname from pg_class c
    where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
  loop
    execute format('drop policy if exists "Deactivated users have no access" on public.%I', t.relname);
    execute format(
      'create policy "Deactivated users have no access" on public.%I as restrictive for all to authenticated '
      'using ((select public.is_active_user())) with check ((select public.is_active_user()))', t.relname);
  end loop;
end $$;

drop policy if exists "Deactivated users have no access" on storage.objects;
create policy "Deactivated users have no access"
  on storage.objects as restrictive for all to authenticated
  using ((select public.is_active_user()))
  with check ((select public.is_active_user()));

------------------------------------------------------------------------------
-- 4. Department and connection requests start as plain requests, and the people
--    on them cannot be swapped afterwards.
------------------------------------------------------------------------------
alter policy "Users can request to join" on public.department_members
  with check (auth.uid() = user_id and status = 'pending' and role = 'member');

-- Requests already waiting would still turn into a head on approval.
update public.department_members set role = 'member' where status = 'pending' and role = 'head';

revoke update on public.department_members from authenticated;
grant update (status, role) on public.department_members to authenticated;

alter policy "Users can create connection requests" on public.connections
  with check (auth.uid() = requester_id and status = 'pending');

revoke update on public.connections from authenticated;
grant update (status) on public.connections to authenticated;

------------------------------------------------------------------------------
-- 5. Likes are added and removed, never edited: the count trigger does not see
--    updates. Reading is covered by "Anyone can view likes".
------------------------------------------------------------------------------
drop policy if exists "Users can manage their own likes" on public.post_likes;
drop policy if exists "Users can like posts" on public.post_likes;
create policy "Users can like posts"
  on public.post_likes for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists "Users can unlike posts" on public.post_likes;
create policy "Users can unlike posts"
  on public.post_likes for delete to authenticated
  using (auth.uid() = user_id);

------------------------------------------------------------------------------
-- 6. These functions run as the owner and skip RLS, so each one checks for a
--    deactivated caller itself. That check is the only change to them.
------------------------------------------------------------------------------

create or replace function public.transfer_coins(p_recipient_id uuid, p_amount numeric, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender         uuid := auth.uid();
  v_sender_balance numeric;
  v_sender_name    text;
  v_recipient_name text;
begin
  if v_sender is null then
    raise exception 'Not authenticated';
  end if;

  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  if v_sender = p_recipient_id then
    raise exception 'Cannot transfer coins to yourself';
  end if;

  if p_amount <= 0 then
    raise exception 'Transfer amount must be greater than zero';
  end if;

  select full_name into v_sender_name    from profiles where id = v_sender;
  select full_name into v_recipient_name from profiles where id = p_recipient_id;

  if v_recipient_name is null and not exists (select 1 from profiles where id = p_recipient_id) then
    raise exception 'Recipient not found';
  end if;

  -- Lock rows in a consistent order to prevent deadlocks.
  if v_sender < p_recipient_id then
    select balance into v_sender_balance from profiles where id = v_sender for update;
    perform balance from profiles where id = p_recipient_id for update;
  else
    perform balance from profiles where id = p_recipient_id for update;
    select balance into v_sender_balance from profiles where id = v_sender for update;
  end if;

  if v_sender_balance < p_amount then
    raise exception 'Insufficient balance';
  end if;

  update profiles set balance = balance - p_amount where id = v_sender;
  update profiles set balance = balance + p_amount where id = p_recipient_id;

  insert into ledger (user_id, amount, transaction_type, description)
    values (v_sender, -p_amount, 'transfer',
            'Sent coins to ' || coalesce(v_recipient_name, 'employee') || coalesce(': ' || p_note, ''));

  insert into ledger (user_id, amount, transaction_type, description)
    values (p_recipient_id, p_amount, 'transfer',
            'Received coins from ' || coalesce(v_sender_name, 'employee') || coalesce(': ' || p_note, ''));

  insert into notifications (user_id, type, message, source_id)
    values (p_recipient_id, 'transfer',
            coalesce(v_sender_name, 'Someone') || ' sent you ' || p_amount || '¢' || coalesce(': ' || p_note, ''),
            v_sender);
end;
$$;

create or replace function public.purchase_perk(p_perk_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user    uuid := auth.uid();
  v_price   numeric;
  v_balance numeric;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  -- Price comes from the catalog, never from the caller.
  select price into v_price from internal_content where id = p_perk_id;
  if v_price is null then
    raise exception 'Item not found';
  end if;

  if exists (select 1 from user_inventory where user_id = v_user and content_id = p_perk_id) then
    raise exception 'You already own this item';
  end if;

  select balance into v_balance from profiles where id = v_user for update;

  if v_balance < v_price then
    raise exception 'Insufficient balance';
  end if;

  update profiles set balance = balance - v_price where id = v_user;

  insert into purchases (user_id, content_id, amount_paid)
    values (v_user, p_perk_id, v_price);

  insert into user_inventory (user_id, content_id)
    values (v_user, p_perk_id)
    on conflict (user_id, content_id) do nothing;

  insert into ledger (user_id, amount, transaction_type, description)
    values (v_user, -v_price, 'purchase', 'Unlocked perk');
end;
$$;

create or replace function public.purchase_marketplace_item(p_item_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_buyer      uuid := auth.uid();
  v_seller_id  uuid;
  v_price      int;
  v_status     marketplace_status;
  v_content_id uuid;
  v_name       text;
  v_balance    int;
  v_fee        int;
  v_proceeds   int;
begin
  if v_buyer is null then
    raise exception 'Not authenticated';
  end if;

  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  select seller_id, price, status, content_id, name
    into v_seller_id, v_price, v_status, v_content_id, v_name
    from marketplace_items where id = p_item_id for update;

  if v_status is null then
    raise exception 'Item not found';
  end if;

  if v_status <> 'available' then
    raise exception 'Item is no longer available';
  end if;

  if v_seller_id = v_buyer then
    raise exception 'Cannot purchase your own listing';
  end if;

  if v_content_id is not null and exists (
    select 1 from user_inventory where user_id = v_buyer and content_id = v_content_id
  ) then
    raise exception 'You already own this item';
  end if;

  if v_content_id is not null and not exists (
    select 1 from user_inventory where user_id = v_seller_id and content_id = v_content_id
  ) then
    raise exception 'Seller no longer owns this item';
  end if;

  select balance into v_balance from profiles where id = v_buyer for update;

  if v_balance < v_price then
    raise exception 'Insufficient balance';
  end if;

  v_fee      := floor(v_price * 0.10);
  v_proceeds := v_price - v_fee;

  update profiles set balance = balance - v_price     where id = v_buyer;
  update profiles set balance = balance + v_proceeds  where id = v_seller_id;

  if v_content_id is not null then
    delete from user_inventory where user_id = v_seller_id and content_id = v_content_id;
    insert into user_inventory (user_id, content_id, acquired_from)
      values (v_buyer, v_content_id, v_seller_id)
      on conflict (user_id, content_id) do nothing;
  end if;

  update marketplace_items set status = 'sold', buyer_id = v_buyer where id = p_item_id;

  if v_content_id is not null then
    update marketplace_items set status = 'hidden'
      where seller_id = v_seller_id and content_id = v_content_id and status = 'available';
  end if;

  insert into ledger (user_id, amount, transaction_type, description)
    values (v_buyer, -v_price, 'exchange_purchase', 'Bought "' || v_name || '"');

  insert into ledger (user_id, amount, transaction_type, description)
    values (v_seller_id, v_proceeds, 'exchange_sale', 'Sold "' || v_name || '" (net of ' || v_fee || '¢ fee)');
end;
$$;

create or replace function public.list_inventory_item(p_content_id uuid, p_price integer)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seller       uuid := auth.uid();
  v_title        text;
  v_description  text;
  v_thumbnail    text;
  v_transferable boolean;
  v_listing_id   uuid;
begin
  if v_seller is null then
    raise exception 'Not authenticated';
  end if;

  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  if p_price < 0 then
    raise exception 'Price cannot be negative';
  end if;

  if not exists (select 1 from user_inventory where user_id = v_seller and content_id = p_content_id) then
    raise exception 'You do not own this item';
  end if;

  select title, description, thumbnail_url, transferable
    into v_title, v_description, v_thumbnail, v_transferable
    from internal_content where id = p_content_id;

  if not v_transferable then
    raise exception 'This item cannot be traded';
  end if;

  if exists (
    select 1 from marketplace_items
    where seller_id = v_seller and content_id = p_content_id and status = 'available'
  ) then
    raise exception 'You already have this item listed';
  end if;

  insert into marketplace_items (seller_id, content_id, name, description, price, image_url, status)
    values (v_seller, p_content_id, v_title, v_description, p_price, v_thumbnail, 'available')
    returning id into v_listing_id;

  return v_listing_id;
end;
$$;

create or replace function public.react_to_post(p_post_id uuid, p_content_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user  uuid := auth.uid();
  v_title text;
  v_url   text;
  v_type  content_type;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  if not exists (select 1 from posts where id = p_post_id) then
    raise exception 'Post not found';
  end if;

  select title, thumbnail_url, content_type
    into v_title, v_url, v_type
    from internal_content where id = p_content_id;

  if v_title is null then
    raise exception 'Sticker not found';
  end if;

  if v_type <> 'sticker' then
    raise exception 'Only stickers can be used as reactions';
  end if;

  insert into post_reactions (user_id, post_id, content_id, sticker_title, sticker_url)
    values (v_user, p_post_id, p_content_id, v_title, v_url)
  on conflict (user_id, post_id, content_id) do nothing;
end;
$$;

create or replace function public.set_featured_badge(p_badge_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  -- null clears the featured badge; the BEFORE UPDATE trigger validates the non-null case.
  update profiles set featured_badge_id = p_badge_id where id = v_user;
end;
$$;

create or replace function public.grant_badge(p_badge_id uuid, p_user_id uuid, p_reason text default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_id    uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated';
  end if;

  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  if not exists (select 1 from profiles where id = v_actor and role = 'admin') then
    raise exception 'Only admins can grant badges';
  end if;

  if not exists (select 1 from badges where id = p_badge_id and is_active) then
    raise exception 'Badge not found or inactive';
  end if;

  if not exists (select 1 from profiles where id = p_user_id) then
    raise exception 'Recipient not found';
  end if;

  if exists (
    select 1 from user_badges
    where user_id = p_user_id and badge_id = p_badge_id and revoked_at is null
  ) then
    raise exception 'This employee already holds that badge';
  end if;

  insert into user_badges (badge_id, user_id, granted_by, reason)
    values (p_badge_id, p_user_id, v_actor, nullif(btrim(coalesce(p_reason, '')), ''))
    returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.revoke_badge(p_user_badge_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor   uuid := auth.uid();
  v_user_id uuid;
  v_badge   uuid;
begin
  if v_actor is null then
    raise exception 'Not authenticated';
  end if;

  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  if not exists (select 1 from profiles where id = v_actor and role = 'admin') then
    raise exception 'Only admins can revoke badges';
  end if;

  update user_badges
     set revoked_at = now(), revoked_by = v_actor
   where id = p_user_badge_id and revoked_at is null
   returning user_id, badge_id into v_user_id, v_badge;

  if not found then
    raise exception 'Grant not found or already revoked';
  end if;

  -- If they were showing this badge next to their name, stop showing it.
  update profiles set featured_badge_id = null
   where id = v_user_id and featured_badge_id = v_badge;
end;
$$;
