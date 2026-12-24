-- Database side of the fixes from the 2026-12-24 feature test: perks can be taken off sale,
-- admins learn who is waiting for approval, replies notify, and starting coins are recorded.

-- ============================================================================
-- 1. Perks and stickers can be taken out of use without deleting them
-- ============================================================================

alter table public.internal_content add column if not exists is_active boolean not null default true;

-- A perk with no link gives the buyer nothing to open.
update public.internal_content c set is_active = false
 where content_type <> 'sticker' and is_active
   and not exists (select 1 from public.perk_links l where l.content_id = c.id);

-- Hidden perks stay visible to people who own them. Hidden stickers stay visible to all, because
-- posts and comments that already use them still have to show the picture.
drop policy if exists "Anyone can view internal content" on public.internal_content;
drop policy if exists "Employees can view what is on sale or theirs" on public.internal_content;
create policy "Employees can view what is on sale or theirs" on public.internal_content
  for select to authenticated using (
    is_active or content_type = 'sticker'
    or exists (select 1 from public.user_inventory i where i.content_id = internal_content.id and i.user_id = (select auth.uid()))
  );

create or replace function public.purchase_perk(p_perk_id uuid) returns void
  language plpgsql security definer set search_path to 'public'
as $$
declare
  v_user    uuid := auth.uid();
  v_price   numeric;
  v_title   text;
  v_type    content_type;
  v_active  boolean;
  v_balance numeric;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;

  select price, title, content_type, is_active into v_price, v_title, v_type, v_active from internal_content where id = p_perk_id;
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
  if not v_active then
    raise exception 'This perk is no longer available';
  end if;
  if not exists (select 1 from perk_links where content_id = p_perk_id) then
    raise exception 'This perk has no link yet. Ask an admin to add it';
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

create or replace function public.react_to_post(p_post_id uuid, p_content_id uuid) returns void
  language plpgsql security definer set search_path to 'public'
as $$
declare
  v_user   uuid := auth.uid();
  v_title  text;
  v_url    text;
  v_type   content_type;
  v_active boolean;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;
  if not is_active_user() then
    raise exception 'Your account has been deactivated';
  end if;
  if not exists (select 1 from posts where id = p_post_id) then
    raise exception 'That post has been deleted';
  end if;

  select title, thumbnail_url, content_type, is_active into v_title, v_url, v_type, v_active
    from internal_content where id = p_content_id;
  if v_title is null then
    raise exception 'Sticker not found';
  end if;
  if v_type <> 'sticker' then
    raise exception 'Only stickers can be used as reactions';
  end if;
  if not v_active then
    raise exception 'This sticker is no longer available';
  end if;

  insert into post_reactions (user_id, post_id, content_id, sticker_title, sticker_url)
    values (v_user, p_post_id, p_content_id, v_title, v_url)
  on conflict (user_id, post_id, content_id) do nothing;
end;
$$;

-- Announces a perk once: when it is added, or later if it was added hidden.
create or replace function public.notify_on_new_perk() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
begin
  if new.content_type <> 'sticker' and new.is_active
     and not exists (select 1 from notifications where type = 'new_perk' and source_id = new.id) then
    insert into notifications (user_id, type, message, source_id)
    select id, 'new_perk', 'New Office Perk available: ' || new.title, new.id from profiles where is_active;
  end if;
  return null;
end;
$$;

drop trigger if exists tr_notify_on_new_perk on public.internal_content;
create trigger tr_notify_on_new_perk after insert on public.internal_content
  for each row execute function public.notify_on_new_perk();
drop trigger if exists tr_notify_on_perk_shown on public.internal_content;
create trigger tr_notify_on_perk_shown after update of is_active on public.internal_content
  for each row when (new.is_active and not old.is_active) execute function public.notify_on_new_perk();

-- ============================================================================
-- 2. New accounts: admins are told, can see the email, and the starting coins are recorded
-- ============================================================================

create or replace function public.handle_new_user() returns trigger
  language plpgsql security definer set search_path to 'public', 'auth'
as $$
declare
  v_name text := coalesce(nullif(btrim(left(new.raw_user_meta_data->>'full_name', 100)), ''), 'Employee User');
begin
  insert into public.profiles (id, full_name, role, balance, is_active)
    values (new.id, v_name, 'employee'::user_role, 1000, false);
  insert into public.ledger (user_id, amount, transaction_type, description)
    values (new.id, 1000, 'starting_coins', 'Starting coins');
  insert into public.notifications (user_id, type, message, source_id)
    select id, 'signup_request', v_name || ' signed up and is waiting for approval', new.id
      from public.profiles where role = 'admin' and is_active;
  return new;
exception when others then
  return new;
end;
$$;

-- Nothing is left to do once the person is approved, or their account is deleted. The record of the
-- starting coins goes too, or no account could be deleted; any other coin history still prevents it.
create or replace function public.clear_signup_notification() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
begin
  delete from notifications where type = 'signup_request' and source_id = old.id;
  if tg_op = 'DELETE' then
    delete from ledger where user_id = old.id and transaction_type = 'starting_coins';
    return old;
  end if;
  return null;
end;
$$;
revoke all on function public.clear_signup_notification() from public, anon, authenticated;

drop trigger if exists tr_clear_signup_on_approval on public.profiles;
create trigger tr_clear_signup_on_approval after update of is_active on public.profiles
  for each row when (new.is_active and not old.is_active) execute function public.clear_signup_notification();
drop trigger if exists tr_clear_signup_on_delete on public.profiles;
create trigger tr_clear_signup_on_delete before delete on public.profiles
  for each row execute function public.clear_signup_notification();

-- Emails live in the auth schema, which the app cannot read.
create or replace function public.admin_list_emails() returns table (id uuid, email text)
  language plpgsql stable security definer set search_path to 'public'
as $$
begin
  if not is_active_user() or not is_admin() then
    raise exception 'Only admins can see email addresses' using errcode = '42501';
  end if;
  return query select u.id, u.email::text from auth.users u;
end;
$$;
revoke all on function public.admin_list_emails() from public, anon;
grant execute on function public.admin_list_emails() to authenticated;

-- Existing accounts got their starting coins without a record, and admins could once change a balance
-- without one. Adding what is missing makes each history add up to the balance, which stays the same.
insert into public.ledger (user_id, amount, transaction_type, description, created_at)
select p.id, missing.amount, missing.type, missing.description, p.created_at
  from public.profiles p
  left join (select user_id, sum(amount) as total from public.ledger group by user_id) l on l.user_id = p.id
  cross join lateral (values
    (1000::numeric, 'starting_coins', 'Starting coins'),
    (p.balance - coalesce(l.total, 0) - 1000, 'correction', 'Earlier balance corrections')
  ) as missing (amount, type, description)
 where p.balance <> coalesce(l.total, 0) and missing.amount <> 0;

-- ============================================================================
-- 3. A reply also tells the person it answers
-- ============================================================================

create or replace function public.handle_comment_count() returns trigger
  language plpgsql security definer set search_path to 'public'
as $$
declare
  v_name   text;
  v_author uuid;
begin
  if tg_op = 'INSERT' then
    update posts set comments_count = comments_count + 1 where id = new.post_id returning author_id into v_author;
    select full_name into v_name from profiles where id = new.user_id;
    if v_author <> new.user_id then
      insert into notifications (user_id, type, message, source_id)
        values (v_author, 'post_comment', v_name || ' commented on your post', new.post_id);
    end if;
    -- The post's author has just been told above.
    insert into notifications (user_id, type, message, source_id)
      select c.user_id, 'post_comment', v_name || ' replied to your comment', new.post_id
        from post_comments c
       where c.id = new.parent_id and c.post_id = new.post_id and c.user_id not in (new.user_id, v_author);
  else
    update posts set comments_count = greatest(0, comments_count - 1) where id = old.post_id;
  end if;
  return null;
end;
$$;

-- ============================================================================
-- 4. Limits on profile text
-- ============================================================================

update public.profiles set bio = left(bio, 1000), location = left(location, 100), skills = left(skills, 500),
       interests = left(interests, 500), job_title = left(job_title, 100)
 where length(bio) > 1000 or length(location) > 100 or length(skills) > 500 or length(interests) > 500 or length(job_title) > 100;
alter table public.profiles
  drop constraint if exists profiles_text_length,
  add constraint profiles_text_length check (
    length(bio) <= 1000 and length(location) <= 100 and length(skills) <= 500 and length(interests) <= 500 and length(job_title) <= 100);
