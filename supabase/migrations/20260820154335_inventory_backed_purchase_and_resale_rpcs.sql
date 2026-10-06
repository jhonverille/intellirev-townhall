-- Buying from the company: now also grants inventory, and blocks re-buying what you own.
drop function if exists public.purchase_perk(uuid, uuid, integer);

create or replace function public.purchase_perk(p_user_id uuid, p_perk_id uuid, p_perk_price integer)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance int;
begin
  if exists (select 1 from user_inventory where user_id = p_user_id and content_id = p_perk_id) then
    raise exception 'You already own this item';
  end if;

  select balance into v_balance from profiles where id = p_user_id for update;

  if v_balance < p_perk_price then
    raise exception 'Insufficient balance';
  end if;

  update profiles set balance = balance - p_perk_price where id = p_user_id;

  insert into purchases (user_id, content_id, amount_paid)
    values (p_user_id, p_perk_id, p_perk_price);

  insert into user_inventory (user_id, content_id)
    values (p_user_id, p_perk_id)
    on conflict (user_id, content_id) do nothing;

  insert into ledger (user_id, amount, transaction_type, description)
    values (p_user_id, -p_perk_price, 'purchase', 'Unlocked perk');
end;
$$;


-- Listing something you own for resale.
create or replace function public.list_inventory_item(p_content_id uuid, p_seller_id uuid, p_price integer)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_title text;
  v_description text;
  v_thumbnail text;
  v_transferable boolean;
  v_listing_id uuid;
begin
  if p_price < 0 then
    raise exception 'Price cannot be negative';
  end if;

  if not exists (select 1 from user_inventory where user_id = p_seller_id and content_id = p_content_id) then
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
    where seller_id = p_seller_id and content_id = p_content_id and status = 'available'
  ) then
    raise exception 'You already have this item listed';
  end if;

  insert into marketplace_items (seller_id, content_id, name, description, price, image_url, status)
    values (p_seller_id, p_content_id, v_title, v_description, p_price, v_thumbnail, 'available')
    returning id into v_listing_id;

  return v_listing_id;
end;
$$;


-- Buying from another employee: transfers ownership, burns a 10% fee as a coin sink.
create or replace function public.purchase_marketplace_item(p_item_id uuid, p_buyer_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_seller_id uuid;
  v_price int;
  v_status marketplace_status;
  v_content_id uuid;
  v_name text;
  v_buyer_balance int;
  v_fee int;
  v_proceeds int;
begin
  select seller_id, price, status, content_id, name
    into v_seller_id, v_price, v_status, v_content_id, v_name
    from marketplace_items where id = p_item_id for update;

  if v_status is null then
    raise exception 'Item not found';
  end if;

  if v_status <> 'available' then
    raise exception 'Item is no longer available';
  end if;

  if v_seller_id = p_buyer_id then
    raise exception 'Cannot purchase your own listing';
  end if;

  if v_content_id is not null and exists (
    select 1 from user_inventory where user_id = p_buyer_id and content_id = v_content_id
  ) then
    raise exception 'You already own this item';
  end if;

  -- Seller must still own what they listed.
  if v_content_id is not null and not exists (
    select 1 from user_inventory where user_id = v_seller_id and content_id = v_content_id
  ) then
    raise exception 'Seller no longer owns this item';
  end if;

  select balance into v_buyer_balance from profiles where id = p_buyer_id for update;

  if v_buyer_balance < v_price then
    raise exception 'Insufficient balance';
  end if;

  v_fee := floor(v_price * 0.10);
  v_proceeds := v_price - v_fee;

  update profiles set balance = balance - v_price where id = p_buyer_id;
  update profiles set balance = balance + v_proceeds where id = v_seller_id;

  -- Transfer ownership.
  if v_content_id is not null then
    delete from user_inventory where user_id = v_seller_id and content_id = v_content_id;
    insert into user_inventory (user_id, content_id, acquired_from)
      values (p_buyer_id, v_content_id, v_seller_id)
      on conflict (user_id, content_id) do nothing;
  end if;

  update marketplace_items set status = 'sold', buyer_id = p_buyer_id where id = p_item_id;

  -- Any other active listings of this item by the seller are void now.
  if v_content_id is not null then
    update marketplace_items set status = 'hidden'
      where seller_id = v_seller_id and content_id = v_content_id and status = 'available';
  end if;

  insert into ledger (user_id, amount, transaction_type, description)
    values (p_buyer_id, -v_price, 'exchange_purchase', 'Bought "' || v_name || '"');

  insert into ledger (user_id, amount, transaction_type, description)
    values (v_seller_id, v_proceeds, 'exchange_sale', 'Sold "' || v_name || '" (net of ' || v_fee || '¢ fee)');
end;
$$;;
