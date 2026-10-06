-- `purchases` predates `user_inventory` and used to serve as the ownership table, which is why it
-- carried UNIQUE(user_id, content_id). Ownership now lives in user_inventory, and once an item can
-- be resold, buying the same item again after selling it is legitimate — the receipt log must be
-- able to record it. Keep purchases as a true append-only audit log.
alter table public.purchases
  drop constraint if exists purchases_user_id_content_id_key;

create index if not exists purchases_user_id_idx on public.purchases (user_id);;
