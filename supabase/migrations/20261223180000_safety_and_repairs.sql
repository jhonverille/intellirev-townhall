-- Closes the coin, post and admin loopholes found in the 2026-12-23 evaluation, repairs the
-- department tools, and removes the Employee Exchange and the sticker shop.

-- ============================================================================
-- 1. Coins: whole numbers, never blank, one charge per purchase, every change recorded
-- ============================================================================

-- A blank balance passed every "can they afford it?" check, because comparisons with null are
-- never true. The upper limit also rules out NaN and Infinity, which count as larger than any number.
update public.profiles set balance = trunc(coalesce(balance, 0)) where balance is null or balance <> trunc(balance);
update public.profiles set role = 'employee' where role is null;
update public.profiles set is_active = true where is_active is null; -- a blank already counted as active
update public.profiles set full_name = 'Employee' where btrim(coalesce(full_name, '')) = '';

alter table public.profiles
  alter column balance set not null,
  alter column role set not null,
  alter column is_active set not null,
  alter column full_name set not null,
  drop constraint if exists profiles_balance_whole,
  drop constraint if exists profiles_full_name_filled,
  add constraint profiles_balance_whole check (balance = trunc(balance) and balance <= 1000000000),
  add constraint profiles_full_name_filled check (btrim(full_name) <> '' and length(full_name) <= 100);

alter table public.internal_content
  drop constraint if exists internal_content_price_whole,
  add constraint internal_content_price_whole check (price = trunc(price) and price <= 1000000000);

create or replace function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path to 'public', 'auth'
as $$
begin
  insert into public.profiles (id, full_name, role, balance, is_active)
  values (
    new.id,
    coalesce(nullif(btrim(left(new.raw_user_meta_data->>'full_name', 100)), ''), 'Employee User'),
    'employee'::user_role,
    1000,
    false
  );
  return new;
exception when others then
  return new;
end;
$$;

create or replace function public.transfer_coins(p_recipient_id uuid, p_amount numeric, p_note text) returns void
  language plpgsql security definer set search_path to 'public'
as $$
declare
  v_sender           uuid := auth.uid();
  v_sender_balance   numeric;
  v_sender_name      text;
  v_recipient_name   text;
  v_recipient_active boolean;
  v_note             text := nullif(btrim(coalesce(p_note, '')), '');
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
  -- "is not true" also refuses a null amount.
  if (p_amount >= 1 and p_amount = trunc(p_amount) and p_amount <= 1000000000) is not true then
    raise exception 'Send a whole number of coins, 1 or more';
  end if;
  if length(v_note) > 200 then
    raise exception 'Keep the message under 200 characters';
  end if;

  -- Lock both rows in a fixed order so two people sending to each other cannot deadlock.
  perform 1 from profiles where id in (v_sender, p_recipient_id) order by id for update;

  select full_name, balance into v_sender_name, v_sender_balance from profiles where id = v_sender;
  select full_name, is_active into v_recipient_name, v_recipient_active from profiles where id = p_recipient_id;
  if v_recipient_active is not true then
    raise exception 'Recipient not found or not active';
  end if;
  if v_sender_balance < p_amount then
    raise exception 'Insufficient balance';
  end if;

  update profiles set balance = balance - p_amount where id = v_sender;
  update profiles set balance = balance + p_amount where id = p_recipient_id;

  insert into ledger (user_id, amount, transaction_type, description) values
    (v_sender, -p_amount, 'transfer', 'Sent coins to ' || v_recipient_name || coalesce(': ' || v_note, '')),
    (p_recipient_id, p_amount, 'transfer', 'Received coins from ' || v_sender_name || coalesce(': ' || v_note, ''));
  insert into notifications (user_id, type, message, source_id)
    values (p_recipient_id, 'transfer', v_sender_name || ' sent you ' || p_amount || '¢' || coalesce(': ' || v_note, ''), v_sender);
end;
$$;

create or replace function public.purchase_perk(p_perk_id uuid) returns void
  language plpgsql security definer set search_path to 'public'
as $$
declare
  v_user    uuid := auth.uid();
  v_price   numeric;
  v_title   text;
  v_type    content_type;
  v_balance numeric;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  select price, title, content_type into v_price, v_title, v_type from internal_content where id = p_perk_id;
  if v_price is null then
    raise exception 'Item not found';
  end if;
  if v_type = 'sticker' then
    raise exception 'Stickers are free to use';
  end if;

  -- Lock first, then check ownership: a second click waits here and then sees the first purchase.
  select balance into v_balance from profiles where id = v_user for update;
  if exists (select 1 from user_inventory where user_id = v_user and content_id = p_perk_id) then
    raise exception 'You already own this item';
  end if;
  if v_balance < v_price then
    raise exception 'Insufficient balance';
  end if;

  update profiles set balance = balance - v_price where id = v_user;
  insert into purchases (user_id, content_id, amount_paid) values (v_user, p_perk_id, v_price);
  insert into user_inventory (user_id, content_id) values (v_user, p_perk_id);
  insert into ledger (user_id, amount, transaction_type, description)
    values (v_user, -v_price, 'purchase', 'Unlocked "' || v_title || '"');
end;
$$;

-- The only way for an admin to change a balance. It adds or removes an amount, so it cannot undo
-- coins earned in the meantime, and it always leaves a ledger entry naming the admin.
create or replace function public.admin_adjust_coins(p_user_id uuid, p_amount numeric, p_reason text) returns numeric
  language plpgsql security definer set search_path to 'public'
as $$
declare
  v_reason  text := nullif(btrim(coalesce(p_reason, '')), '');
  v_admin   text;
  v_balance numeric;
begin
  if not is_admin() then
    raise exception 'Only admins can change balances' using errcode = '42501';
  end if;
  if (p_amount <> 0 and p_amount = trunc(p_amount) and abs(p_amount) <= 1000000000) is not true then
    raise exception 'Enter a whole number of coins to add or remove';
  end if;
  if v_reason is null or length(v_reason) > 200 then
    raise exception 'Give a reason of up to 200 characters';
  end if;

  select balance into v_balance from profiles where id = p_user_id for update;
  if v_balance is null then
    raise exception 'Employee not found';
  end if;
  if v_balance + p_amount < 0 then
    raise exception 'They only have % coins', v_balance;
  end if;

  select full_name into v_admin from profiles where id = auth.uid();
  update profiles set balance = balance + p_amount where id = p_user_id returning balance into v_balance;
  insert into ledger (user_id, amount, transaction_type, description)
    values (p_user_id, p_amount, 'admin_adjustment',
            case when p_amount > 0 then 'Added by ' else 'Removed by ' end || v_admin || ': ' || v_reason);
  insert into notifications (user_id, type, message, source_id)
    values (p_user_id, 'transfer',
            v_admin || case when p_amount > 0 then ' gave you ' else ' removed ' end || abs(p_amount) || '¢: ' || v_reason,
            auth.uid());
  return v_balance;
end;
$$;

-- ============================================================================
-- 2. Profiles: what employees cannot set themselves, and always one admin
-- ============================================================================

-- True for a file in the signed-in user's own folder of this project's public storage, so nobody
-- can make colleagues' browsers load an address of their choosing. The project's address comes from
-- the sign-in token ("iss"), which only the auth service can write; the general form is a fallback.
create or replace function public.is_own_upload(p_url text, p_bucket text) returns boolean
  language sql stable set search_path to 'public'
as $$
  with token as (select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'iss' as iss)
  select coalesce(
    p_url ~ ('^(https://[a-z0-9]+\.supabase\.co|http://(localhost|127\.0\.0\.1)(:[0-9]+)?)/storage/v1/object/public/'
             || p_bucket || '/' || auth.uid()::text || '/[^/]+$')
    and (iss !~ '^https?://.+/auth/v1$' or starts_with(p_url, regexp_replace(iss, '/auth/v1$', '/storage/'))) is not false,
    false)
  from token;
$$;

-- Lets the admin panel tell a new account waiting for approval from one that was switched off.
alter table public.profiles add column if not exists approved_at timestamptz;
update public.profiles set approved_at = created_at where is_active and approved_at is null;

create or replace function public.set_approved_at() returns trigger
  language plpgsql set search_path to 'public'
as $$
begin
  new.approved_at := coalesce(old.approved_at, now());
  return new;
end;
$$;
drop trigger if exists tr_set_approved_at on public.profiles;
create trigger tr_set_approved_at before update of is_active on public.profiles
  for each row when (new.is_active) execute function public.set_approved_at();

create or replace function public.protect_profile_privileged_columns() returns trigger
  language plpgsql set search_path to 'public'
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if new.balance is distinct from old.balance then
      raise exception 'Balances can only be changed with a recorded coin adjustment' using errcode = '42501';
    end if;
    if not public.is_admin() then
      if new.role is distinct from old.role or new.is_active is distinct from old.is_active
         or new.approved_at is distinct from old.approved_at then
        raise exception 'Only admins can change role or active status' using errcode = '42501';
      end if;
      if new.full_name is distinct from old.full_name
         or new.job_title is distinct from old.job_title
         or new.department is distinct from old.department then
        raise exception 'Only admins can change names, job titles and departments' using errcode = '42501';
      end if;
      if new.avatar_url is distinct from old.avatar_url and new.avatar_url is not null
         and not public.is_own_upload(new.avatar_url, 'avatars') then
        raise exception 'Upload a photo instead of linking to one' using errcode = '42501';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create or replace function public.keep_one_active_admin() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
begin
  -- One at a time, so two admins cannot remove each other at the same moment.
  perform pg_advisory_xact_lock(hashtext('keep_one_active_admin'));
  if not exists (select 1 from profiles where role = 'admin' and is_active and id <> old.id) then
    raise exception 'This is the only active admin. Make someone else an admin first.';
  end if;
  return new;
end;
$$;
drop trigger if exists tr_keep_one_active_admin on public.profiles;
create trigger tr_keep_one_active_admin before update of role, is_active on public.profiles
  for each row when (old.role = 'admin' and old.is_active and not (new.role = 'admin' and new.is_active))
  execute function public.keep_one_active_admin();

-- ============================================================================
-- 3. Posts and comments
-- ============================================================================

-- Counters and dates are set by the database; employees may only write these columns.
revoke all on public.posts, public.post_comments, public.notifications from authenticated;
grant select, delete on public.posts, public.post_comments to authenticated;
grant insert (author_id, content, image_url, shared_post_id, share_comment) on public.posts to authenticated;
grant update (content, share_comment) on public.posts to authenticated;
grant insert (post_id, user_id, content, parent_id) on public.post_comments to authenticated;
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;

alter table public.posts
  drop constraint if exists posts_text_length,
  add constraint posts_text_length check (length(content) <= 5000 and length(share_comment) <= 1000);
alter table public.post_comments
  drop constraint if exists post_comments_text_length,
  add constraint post_comments_text_length check (length(content) <= 2000);

drop policy if exists "Users can create their own posts" on public.posts;
create policy "Users can create their own posts" on public.posts for insert to authenticated
  with check (auth.uid() = author_id and (image_url is null or public.is_own_upload(image_url, 'post_images')));

drop policy if exists "Users can delete their own posts" on public.posts;
drop policy if exists "Authors and admins can delete posts" on public.posts;
create policy "Authors and admins can delete posts" on public.posts for delete to authenticated
  using (auth.uid() = author_id or public.is_admin());
drop policy if exists "Users can delete their own comments" on public.post_comments;
drop policy if exists "Authors and admins can delete comments" on public.post_comments;
create policy "Authors and admins can delete comments" on public.post_comments for delete to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- Removing a post should also be able to remove its picture, which is public to anyone with the link.
drop policy if exists "Authors and admins can delete post images" on storage.objects;
create policy "Authors and admins can delete post images" on storage.objects for delete to authenticated
  using (bucket_id = 'post_images' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin()));

-- A share used to copy the original's text, which stayed under the sharer's name after the
-- original was deleted. Now a share only points at the original (never at another share), and stays
-- marked as a share.
alter table public.posts add column if not exists is_share boolean not null default false;
update public.posts set is_share = true where (shared_post_id is not null or share_comment is not null) and not is_share;
with recursive chain as (
  select s.id, o.id as target, o.shared_post_id as next, 1 as depth
    from public.posts s join public.posts o on o.id = s.shared_post_id where o.shared_post_id is not null
  union all
  select c.id, o.id, o.shared_post_id, c.depth + 1 from chain c join public.posts o on o.id = c.next where c.depth < 50
)
update public.posts s set shared_post_id = c.target from chain c where c.id = s.id and c.next is null;
update public.posts set content = null where is_share and content is not null;

create or replace function public.prepare_share() returns trigger
  language plpgsql set search_path to 'public'
as $$
begin
  if tg_op = 'INSERT' then
    new.is_share := new.shared_post_id is not null;
    new.shared_post_id := (select coalesce(p.shared_post_id, p.id) from posts p where p.id = new.shared_post_id);
    if new.is_share and new.shared_post_id is null then
      raise exception 'That post has been deleted';
    end if;
  end if;
  if new.is_share then
    new.content := null;
  end if;
  return new;
end;
$$;
drop trigger if exists tr_prepare_share on public.posts;
create trigger tr_prepare_share before insert or update of content on public.posts
  for each row execute function public.prepare_share();

-- Comment likes were stored but never counted.
create or replace function public.sync_comment_likes() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
begin
  if tg_op = 'INSERT' then
    update post_comments set likes_count = coalesce(likes_count, 0) + 1 where id = new.comment_id;
  else
    update post_comments set likes_count = greatest(0, coalesce(likes_count, 0) - 1) where id = old.comment_id;
  end if;
  return null;
end;
$$;
drop trigger if exists tr_sync_comment_likes on public.comment_likes;
create trigger tr_sync_comment_likes after insert or delete on public.comment_likes
  for each row execute function public.sync_comment_likes();
update public.post_comments c set likes_count = n.total
  from (select pc.id, count(l.id)::int as total from public.post_comments pc
          left join public.comment_likes l on l.comment_id = pc.id group by pc.id) n
 where n.id = c.id and c.likes_count is distinct from n.total;

-- ============================================================================
-- 4. Notifications: no flooding, no leftovers, delivered live
-- ============================================================================

-- Liking and unliking over and over used to add a notification each time. Coin messages are
-- exempt: two equal transfers are two events.
create or replace function public.skip_repeated_notification() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
begin
  if new.type <> 'transfer' and exists (
    select 1 from notifications
     where user_id = new.user_id and not is_read and type = new.type
       and message = new.message and source_id is not distinct from new.source_id
  ) then
    return null;
  end if;
  return new;
end;
$$;
drop trigger if exists tr_skip_repeated_notification on public.notifications;
create trigger tr_skip_repeated_notification before insert on public.notifications
  for each row execute function public.skip_repeated_notification();

-- A request that was answered or withdrawn no longer needs an answer.
create or replace function public.clear_request_notification() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
begin
  if tg_op = 'DELETE' or new.status = 'accepted' then
    delete from notifications where source_id = old.id and type in ('connection_request', 'dept_request');
  end if;
  return null;
end;
$$;
drop trigger if exists tr_clear_request_notification on public.connections;
create trigger tr_clear_request_notification after update of status or delete on public.connections
  for each row execute function public.clear_request_notification();
drop trigger if exists tr_clear_request_notification on public.department_members;
create trigger tr_clear_request_notification after update of status or delete on public.department_members
  for each row execute function public.clear_request_notification();
delete from public.notifications n where n.type = 'connection_request'
  and not exists (select 1 from public.connections c where c.id = n.source_id and c.status = 'pending');

-- The app listens for new notifications, but the table was never published for live updates.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications') then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- ============================================================================
-- 5. Departments
-- ============================================================================

-- Heads approve and remove members. Only the functions below change who is head: a head could
-- hand the role to anyone, who could then remove them.
revoke update (role) on public.department_members from authenticated;

drop policy if exists "Users can request to join" on public.department_members;
create policy "Users can request to join" on public.department_members for insert to authenticated
  with check (auth.uid() = user_id and status = 'pending' and role = 'member'
              and exists (select 1 from public.departments d where d.id = department_id and d.is_active));

-- With no head, the request goes to the admins; it used to reach nobody.
create or replace function public.notify_on_dept_request() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
declare
  v_head uuid;
  v_dept text;
begin
  -- A head whose account is switched off cannot answer, so the admins get the request.
  select h.id, d.name into v_head, v_dept
    from departments d left join profiles h on h.id = d.head_id and h.is_active
   where d.id = new.department_id;
  if tg_op = 'INSERT' and new.status = 'pending' then
    insert into notifications (user_id, type, message, source_id)
    select p.id, 'dept_request', r.full_name || ' requested to join ' || v_dept, new.id
      from profiles p, profiles r
     where r.id = new.user_id and p.id <> new.user_id and p.is_active
       and (p.id = v_head or (v_head is null and p.role = 'admin'));
  elsif tg_op = 'UPDATE' and new.status = 'accepted' and old.status = 'pending' then
    insert into notifications (user_id, type, message, source_id)
    values (new.user_id, 'dept_accepted', 'You have been approved to join ' || v_dept || '!', new.id);
  end if;
  return new;
end;
$$;

-- Keeps the department shown on a profile, and the department's head, in step with membership.
create or replace function public.sync_profile_department() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
declare
  v_user uuid := coalesce(new.user_id, old.user_id);
begin
  if tg_op = 'DELETE' and old.role = 'head' then
    update departments set head_id = null where id = old.department_id and head_id = old.user_id;
  end if;
  update profiles set department = (
    select d.name from department_members m join departments d on d.id = m.department_id
     where m.user_id = v_user and m.status = 'accepted' order by m.joined_at desc nulls last limit 1
  ) where id = v_user and 'accepted' in (old.status, new.status);
  return null;
end;
$$;

create or replace function public.sync_department_changes() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
begin
  if old.is_active is distinct from false and new.is_active = false then
    delete from department_members where department_id = new.id;
  elsif new.name is distinct from old.name then
    update profiles set department = new.name where department = old.name
      and id in (select user_id from department_members where department_id = new.id and status = 'accepted');
  end if;
  return null;
end;
$$;
drop trigger if exists tr_sync_department_changes on public.departments;
create trigger tr_sync_department_changes after update of name, is_active on public.departments
  for each row execute function public.sync_department_changes();
-- Departments deactivated before today still have members attached.
delete from public.department_members m using public.departments d where d.id = m.department_id and d.is_active = false;

-- The old admin panel could name a head without making them a member, and such a head cannot
-- approve anyone. Without a head, requests go to the admins until they choose one again.
update public.departments d set head_id = null
 where head_id is not null and not exists (
   select 1 from public.department_members m
    where m.department_id = d.id and m.user_id = d.head_id and m.role = 'head' and m.status = 'accepted');

-- Both run as one step: they either finish or change nothing.
create or replace function public.admin_transfer_member(p_user_id uuid, p_department_id uuid) returns void
  language plpgsql security definer set search_path to 'public'
as $$
begin
  if not is_admin() then
    raise exception 'Only admins can move people between departments' using errcode = '42501';
  end if;
  if not exists (select 1 from departments where id = p_department_id and is_active) then
    raise exception 'Department not found or not active';
  end if;
  if not exists (select 1 from profiles where id = p_user_id) then
    raise exception 'Employee not found';
  end if;
  delete from department_members where user_id = p_user_id and department_id <> p_department_id;
  insert into department_members (department_id, user_id, status, role)
    values (p_department_id, p_user_id, 'accepted', 'member')
    on conflict (department_id, user_id) do update set status = 'accepted';
end;
$$;

-- Pass null to leave the department without a head.
create or replace function public.admin_set_department_head(p_department_id uuid, p_user_id uuid) returns void
  language plpgsql security definer set search_path to 'public'
as $$
begin
  if not is_admin() then
    raise exception 'Only admins can choose a department head' using errcode = '42501';
  end if;
  if p_user_id is not null then
    if not exists (select 1 from profiles where id = p_user_id and is_active) then
      raise exception 'Employee not found or not active';
    end if;
    perform admin_transfer_member(p_user_id, p_department_id);
  end if;
  update department_members set role = case when user_id = p_user_id then 'head' else 'member' end
   where department_id = p_department_id and role <> case when user_id = p_user_id then 'head' else 'member' end;
  update departments set head_id = p_user_id where id = p_department_id;
end;
$$;

revoke all on function public.admin_adjust_coins(uuid, numeric, text), public.admin_transfer_member(uuid, uuid),
  public.admin_set_department_head(uuid, uuid), public.is_own_upload(text, text) from public, anon;
grant execute on function public.admin_adjust_coins(uuid, numeric, text), public.admin_transfer_member(uuid, uuid),
  public.admin_set_department_head(uuid, uuid), public.is_own_upload(text, text) to authenticated;

-- ============================================================================
-- 6. Upkeep
-- ============================================================================

-- What the app looks up on every page load, and had to scan whole tables for.
create index if not exists posts_created_at_idx on public.posts (created_at desc, id desc);
create index if not exists post_comments_post_id_idx on public.post_comments (post_id);
create index if not exists post_likes_post_id_idx on public.post_likes (post_id);
create index if not exists notifications_user_id_idx on public.notifications (user_id, created_at desc);

-- The app never empties, references or adds triggers to a table.
revoke truncate, references, trigger on all tables in schema public from authenticated;

-- ============================================================================
-- 7. Removed: Employee Exchange, sticker shop, unused functions
-- ============================================================================

-- Past listings stay in the table for the record; the app can no longer reach it.
drop function if exists public.list_inventory_item(uuid, integer);
drop function if exists public.purchase_marketplace_item(uuid);
drop function if exists public.increment_shares_count(uuid);
drop function if exists public.slugify_shortcode(text);
revoke all on public.marketplace_items from authenticated;
drop policy if exists "Anyone can view available marketplace items" on public.marketplace_items;
drop policy if exists "Users can view their own listings and purchases" on public.marketplace_items;
delete from public.platform_features where key in ('exchange', 'sticker_shop');
