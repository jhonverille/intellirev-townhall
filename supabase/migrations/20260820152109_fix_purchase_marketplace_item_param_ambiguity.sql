drop function if exists public.purchase_marketplace_item(uuid, uuid);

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
  v_name text;
  v_buyer_balance int;
begin
  -- Row lock the item to prevent double-purchase
  select seller_id, price, status, name into v_seller_id, v_price, v_status, v_name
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

  -- Row lock the buyer's profile to prevent double-spending
  select balance into v_buyer_balance from profiles where id = p_buyer_id for update;

  if v_buyer_balance < v_price then
    raise exception 'Insufficient balance';
  end if;

  update profiles set balance = balance - v_price where id = p_buyer_id;
  update profiles set balance = balance + v_price where id = v_seller_id;

  update marketplace_items set status = 'sold', buyer_id = p_buyer_id where id = p_item_id;

  insert into ledger (user_id, amount, transaction_type, description)
  values (p_buyer_id, -v_price, 'exchange_purchase', 'Bought "' || v_name || '"');

  insert into ledger (user_id, amount, transaction_type, description)
  values (v_seller_id, v_price, 'exchange_sale', 'Sold "' || v_name || '"');
end;
$$;;
