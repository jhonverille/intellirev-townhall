alter table public.marketplace_items
  add column if not exists buyer_id uuid references public.profiles(id);

create or replace function public.purchase_marketplace_item(item_id uuid, buyer_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  item_seller_id uuid;
  item_price int;
  item_status marketplace_status;
  item_name text;
  buyer_balance int;
begin
  -- Row lock the item to prevent double-purchase
  select seller_id, price, status, name into item_seller_id, item_price, item_status, item_name
  from marketplace_items where id = item_id for update;

  if item_status is null then
    raise exception 'Item not found';
  end if;

  if item_status <> 'available' then
    raise exception 'Item is no longer available';
  end if;

  if item_seller_id = buyer_id then
    raise exception 'Cannot purchase your own listing';
  end if;

  -- Row lock the buyer's profile to prevent double-spending
  select balance into buyer_balance from profiles where id = buyer_id for update;

  if buyer_balance < item_price then
    raise exception 'Insufficient balance';
  end if;

  update profiles set balance = balance - item_price where id = buyer_id;
  update profiles set balance = balance + item_price where id = item_seller_id;

  update marketplace_items set status = 'sold', buyer_id = buyer_id where id = item_id;

  insert into ledger (user_id, amount, transaction_type, description)
  values (buyer_id, -item_price, 'exchange_purchase', 'Bought "' || item_name || '"');

  insert into ledger (user_id, amount, transaction_type, description)
  values (item_seller_id, item_price, 'exchange_sale', 'Sold "' || item_name || '"');
end;
$$;;
