-- Recognition badges deliberately live OUTSIDE internal_content/user_inventory:
--   * internal_content.price and content_url are NOT NULL — a badge has neither
--   * notify_on_new_perk would announce every badge to the whole company as a purchasable perk
--   * anything in internal_content is fetched unfiltered into the shop and rendered with a
--     purchase handler, so non-purchasability would depend on remembering a WHERE clause
--   * purchase_marketplace_item MOVES user_inventory rows between users — a badge sitting there
--     is one bug away from being tradeable, which would destroy the recognition signal.

create table if not exists public.badges (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,
  icon        text not null default '🏆',
  color       text not null default '#f59e0b',
  tier        text not null default 'standard'
              check (tier in ('standard', 'silver', 'gold', 'platinum')),
  is_active   boolean not null default true,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

alter table public.badges enable row level security;

drop policy if exists "Anyone can view badges" on public.badges;
create policy "Anyone can view badges"
  on public.badges for select using (true);

-- Admin catalog convention, matching internal_content / departments / platform_features.
drop policy if exists "Admins can manage badges" on public.badges;
create policy "Admins can manage badges"
  on public.badges for all
  using (exists (select 1 from public.profiles where id = auth.uid() and role = 'admin'));


create table if not exists public.user_badges (
  id         uuid primary key default gen_random_uuid(),
  badge_id   uuid not null references public.badges(id)   on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  granted_by uuid references public.profiles(id) on delete set null,
  reason     text,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  revoked_by uuid references public.profiles(id) on delete set null
);

-- One ACTIVE grant per (user, badge); re-granting after a revoke is allowed.
create unique index if not exists user_badges_active_unique
  on public.user_badges (user_id, badge_id) where revoked_at is null;

create index if not exists user_badges_user_active_idx
  on public.user_badges (user_id) where revoked_at is null;

alter table public.user_badges enable row level security;

-- SELECT only, no write policies — grants are minted exclusively by RPC.
-- This mirrors user_inventory's "protected data" convention.
drop policy if exists "Anyone can view badge grants" on public.user_badges;
create policy "Anyone can view badge grants"
  on public.user_badges for select using (true);

-- Revocation is soft (this is an HR record), which means every read must filter revoked rows.
-- Read from this view rather than the table so that is hard to forget.
create or replace view public.active_user_badges as
  select * from public.user_badges where revoked_at is null;;
