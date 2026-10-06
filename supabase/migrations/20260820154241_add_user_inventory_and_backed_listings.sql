-- Recognition items (badges) will be granted, never traded.
alter table public.internal_content
  add column if not exists transferable boolean not null default true;

-- Current ownership state, as opposed to `purchases` which is an append-only receipt log.
create table if not exists public.user_inventory (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  content_id uuid not null references public.internal_content(id) on delete cascade,
  acquired_at timestamptz not null default now(),
  acquired_from uuid references public.profiles(id),  -- null = bought from the company
  unique (user_id, content_id)
);

alter table public.user_inventory enable row level security;

drop policy if exists "Inventory is viewable by everyone" on public.user_inventory;
create policy "Inventory is viewable by everyone"
  on public.user_inventory for select using (true);

-- Listings must point at a real catalog item the seller owns.
alter table public.marketplace_items
  add column if not exists content_id uuid references public.internal_content(id) on delete cascade;

-- The same owned item cannot be listed twice at once.
drop index if exists marketplace_items_one_active_listing;
create unique index marketplace_items_one_active_listing
  on public.marketplace_items (seller_id, content_id)
  where status = 'available' and content_id is not null;

-- Backfill inventory from existing purchase receipts.
insert into public.user_inventory (user_id, content_id, acquired_at)
select distinct on (user_id, content_id) user_id, content_id, created_at
from public.purchases
order by user_id, content_id, created_at
on conflict (user_id, content_id) do nothing;;
