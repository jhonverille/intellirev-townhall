-- These RPCs took the acting user (and, for purchase_perk, the PRICE) as caller-supplied
-- parameters and never checked auth.uid(). Being SECURITY DEFINER, RLS did not protect them:
-- any authenticated user could spend someone else's coins, list someone else's property, or
-- buy a perk for a price they chose. Drop the old signatures so the vulnerable overloads
-- cannot be called, and derive everything trustworthy server-side.

drop function if exists public.purchase_perk(uuid, uuid, integer);
drop function if exists public.list_inventory_item(uuid, uuid, integer);
drop function if exists public.purchase_marketplace_item(uuid, uuid);
drop function if exists public.transfer_coins(uuid, uuid, numeric, text);


create function public.purchase_perk(p_perk_id uuid)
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


create function public.list_inventory_item(p_content_id uuid, p_price integer)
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


create function public.purchase_marketplace_item(p_item_id uuid)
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


create function public.transfer_coins(p_recipient_id uuid, p_amount numeric, p_note text)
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
$$;;
