# TOWNHALL — Full Reference Documentation

> Generated: 2026-07-01  
> Latest: Sticker reactions — stickers are ownable/tradeable catalog items (`content_type = 'sticker'`)
> used as a reaction vocabulary on posts via `react_to_post`/`get_post_reaction_summary`
> (§4.6 `post_reactions`, §4.7). Bought from inside the reaction picker's own Shop tab, not the sidebar
> Office Perks widget, which excludes stickers entirely. A reaction survives its sticker later being
> resold — `sticker_title`/`sticker_url` are snapshotted at react time. See §6.4 "Shared components"
> for `PostReactions.tsx`, and the `PostImageModal.tsx` entry for its two-layout-branch trap.
>
> Recognition badges — admin-granted, never tradeable, with one badge featurable beside your
> name across the app. See §4.6 (`badges`, `user_badges`) and §4.7 (`grant_badge`, `revoke_badge`,
> `set_featured_badge`). `profiles.featured_badge_id` is protected by a BEFORE UPDATE trigger, not just
> the RPC, because `profiles` carries a permissive self-update policy — without it any user could
> PATCH themselves a badge they were never awarded.
>
> Last Updated: 2026-08-20 — All 22 known issues resolved (Priority 1, 2, and 3 complete). Employee Exchange reworked from free-text listings into an inventory-backed resale market: added `user_inventory`, a `transferable` flag for non-tradeable recognition items, and a 10% resale burn as a coin sink. **Security: all coin-moving RPCs now derive the acting user from `auth.uid()` — they previously accepted it as a parameter, allowing any user to spend another's balance (see §4.7).** Added a My Collection view, shared query/content-type helpers (§4.5), and corrected the `Notification` interface, which declared four columns that do not exist. See §4.6 and §4.7.  
> Scope: Complete codebase audit, architecture reference, component guide, known issues, and work roadmap.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Commands](#2-commands)
3. [Environment Setup](#3-environment-setup)
4. [Architecture](#4-architecture)
   - 4.1 [Pages](#41-pages)
   - 4.2 [State & Context Model](#42-state--context-model)
   - 4.3 [Component Hierarchy](#43-component-hierarchy)
   - 4.4 [Data Flow Diagram](#44-data-flow-diagram)
   - 4.5 [Supabase Integration](#45-supabase-integration)
   - 4.6 [Database Tables](#46-database-tables)
   - 4.7 [Coin Economy](#47-coin-economy)
   - 4.8 [Feature Flags](#48-feature-flags)
   - 4.9 [Styling Rules](#49-styling-rules)
5. [TypeScript Types](#5-typescript-types)
6. [Component Reference](#6-component-reference)
   - 6.1 [Pages](#61-pages)
   - 6.2 [Context](#62-context)
   - 6.3 [Sections](#63-sections)
   - 6.4 [Widgets](#64-widgets)
   - 6.5 [Modals](#65-modals)
   - 6.6 [Navigation](#66-navigation)
7. [Known Issues & Bugs](#7-known-issues--bugs)
8. [Prioritized Work Roadmap](#8-prioritized-work-roadmap)

---

## 1. Project Overview

**Townhall** is an internal employee engagement web platform built for enterprise use. It functions as a company-wide social network combined with an HR-managed coin economy and a digital perks marketplace.

### Core Features

| Feature | Description |
|---|---|
| Social Feed | Employees post updates, attach images, like, comment (with nested replies), share, save posts, and **react with owned stickers** |
| Office Perks | Admin-curated movies and games purchasable with HR Coins |
| Employee Exchange | Secondary market: employees resell internal digital items they own (a movie unlocked from Office Perks, cosmetics, etc.) to each other at their own price |
| Departments | Hierarchical org units; employees request to join, department heads approve/reject |
| Network | LinkedIn-style connection system with follow requests and a colleague suggestion feed |
| Wallet | Coin balance display and transaction ledger |
| Notifications | Real-time alerts for likes, connections, department events |
| Admin Panel | Separate dashboard for managing users, departments, perks, and feature flags |

### Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| UI | React 18, Tailwind CSS, Lucide React icons |
| Backend | Supabase (PostgreSQL + Auth + Realtime + Storage) |
| Auth middleware | `@supabase/ssr` edge middleware |
| Utilities | `clsx`, `tailwind-merge` |
| Validation | `npm run build` (no test suite) |

---

## 2. Commands

```bash
npm run dev      # Start development server at http://localhost:3000
npm run build    # Production build — also validates TypeScript (use this to verify changes)
npm run lint     # ESLint via next lint
npm run start    # Start production server (requires build first)
```

> **Important:** There is no test suite. Always run `npm run build` after making changes to catch TypeScript and compilation errors before declaring anything done.

---

## 3. Environment Setup

Create a `.env.local` file in the project root with the following variables:

```env
NEXT_PUBLIC_SUPABASE_URL=<your-supabase-project-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

Both values are found in your Supabase project under **Settings → API**.

---

## 4. Architecture

### 4.1 Pages

| Route | File | Description |
|---|---|---|
| `/` | `src/app/page.tsx` | Main dashboard. Single large `"use client"` component (`Dashboard`) that owns **all application state** and all Supabase data-fetching for the entire app. Provides state downward via `DashboardContext`. |
| `/login` | `src/app/login/page.tsx` | Auth page. Handles sign-in and sign-up via Supabase Auth. Displays test account credentials. Supports Employee and Admin role registration. |
| `/admin` | `src/app/admin/page.tsx` | Standalone admin dashboard. Manages users, perks, departments, and feature flags. **Completely separate** from the main dashboard — no shared context. Only accessible to `admin`-role users (client-side redirect). |

### 4.2 State & Context Model

The application uses a single, centralised state model:

- **`src/app/page.tsx` (`Dashboard`)** — owns 50+ `useState` hooks. All handlers and all Supabase calls live here.
- **`src/context/DashboardContext.tsx`** — is **shape only**. It defines the `DashboardContextValue` interface and the `useDashboard()` hook, but contains zero logic. All state and handlers are declared in `Dashboard` and passed into `<DashboardContext.Provider value={...}>`.
- **Child components** — consume state exclusively via `useDashboard()`. They do not own their own state (except local UI toggles) and do not call Supabase directly (with the exception of `ShareModal`, which has its own insert call).

### 4.3 Component Hierarchy

```
src/app/page.tsx (Dashboard)
│
├── DashboardContext.Provider
│
├── <nav>                          Top navigation bar (search, notifications, logout)
│
├── <aside> (left)                 Left sidebar
│   ├── NavItem (News Feed)
│   │   └── NavItem (sub-items: Recent, Popular, Discover)
│   ├── NavItem (My Articles)
│   ├── NavItem (Saved Posts)
│   ├── NavItem (Memories)        ← stub, no destination
│   ├── NavItem (Wallet)          ← stub, no destination
│   ├── NavItem (People)
│   ├── NavItem (Pages)           ← stub
│   ├── NavItem (Departments)
│   ├── NavItem (Events)          ← stub
│   ├── NavItem (Watch)           ← stub
│   ├── NavItem (Blogs)           ← stub
│   ├── NavItem (Marketplace)     ← stub
│   ├── NavItem (Funding)         ← stub
│   ├── NavItem (Jobs)            ← stub
│   └── NavItem (Movies)          ← stub
│
├── <main>                         Main content area (tab-conditional)
│   ├── <NewsFeed />               feed | feed_recent | feed_popular | feed_discover | saved_posts | my_articles
│   ├── <ProfileSection />         profile
│   ├── <WalletSection />          wallet (full transaction ledger view)
│   └── <DepartmentsSection />     departments
│
├── <aside> (right)                Right sidebar
│   ├── <WalletWidget />
│   ├── <OfficePerksWidget />
│   ├── Employee Exchange (inline) ← "List Item" opens <ListExchangeItemModal />;
│   │                                 each listing has a Buy button (purchase_marketplace_item RPC)
│   └── <NetworkWidget />
│
└── Modals (portal-level)
    ├── <ShareModal />
    ├── <ProfileModal />
    ├── <PostImageModal />         full-post/image lightbox with comment thread
    ├── <SendCoinsModal />         peer-to-peer coin transfer
    └── <ListExchangeItemModal />  create Employee Exchange listing
```

### 4.4 Data Flow Diagram

```
┌─────────────────────────────────────────────────────┐
│                  Supabase                           │
│  (PostgreSQL + Auth + Realtime + Storage)           │
└──────────┬──────────────────────────────────────────┘
           │  Direct client calls (no API routes)
           ▼
┌─────────────────────────────────────────────────────┐
│           src/app/page.tsx  (Dashboard)             │
│                                                     │
│  useState ×50+                                      │
│  handleCreatePost()    handleLike()                 │
│  handlePurchase()      handleConnect()              │
│  toggleComments()      handlePostComment()          │
│  fetchProfile()        loadMorePosts()              │
│  ... all handlers live here ...                     │
└──────────┬──────────────────────────────────────────┘
           │  contextValue = { all state + handlers }
           ▼
┌─────────────────────────────────────────────────────┐
│         DashboardContext.Provider                   │
└──────────┬──────────────────────────────────────────┘
           │  useDashboard() hook
           ▼
┌──────────────────────────────────────────────────────┐
│  Child Components (read-only consumers)              │
│  NewsFeed │ ProfileSection │ WalletSection           │
│  DepartmentsSection │ WalletWidget │ OfficePerksWidget│
│  NetworkWidget │ ShareModal │ ProfileModal            │
│  PostImageModal │ SendCoinsModal                     │
│  ListExchangeItemModal │ NavItem                     │
└──────────────────────────────────────────────────────┘
```

**Key rule:** State flows **down** through context. Events flow **up** by calling handlers from context. Components never mutate state directly — they call a handler from `useDashboard()`.

### 4.5 Supabase Integration

| File | Client Type | Purpose |
|---|---|---|
| `src/lib/supabase.ts` | `createBrowserClient` (SSR) | Singleton browser client used by all client components |
| `src/middleware.ts` | `createServerClient` (edge) | Validates session on every request; redirects unauthenticated users to `/login`; signs out deactivated users (`is_active === false` in `app_metadata`) |
| Storage bucket `stickers` | — | Custom sticker art, Slack-style. Public read; **admin-only** write (unlike the `avatars`/`post_images` buckets, which any authenticated user may write to) because stickers are priced shop stock, not user content. Enforced by RLS on `storage.objects` via `is_admin()`. 512KB cap, MIME allowlist of `gif/png/jpeg/webp/apng`. **Animated GIF/WebP/APNG are the point** — they animate natively in an `<img>`, which is all the sticker components render, so no player or special handling exists or is needed. Uploaded from the admin perk form when Type = Sticker; filenames are `crypto.randomUUID()` so replacing art can't be defeated by CDN caching of a reused path. |
| `src/lib/queries.ts` | — | **Shared select strings.** Every embedded profile composes `PROFILE_FIELDS`, so adding a joined field to authors/commenters/peers is a one-line change here. |
| `src/lib/contentType.tsx` | — | **Catalog-type presentation** (`contentTypeIcon`, `contentTypeLabel`, `contentTypeAction`). |

- **Embedding `badges` from `profiles` must name the FK.** There are two relationships between the
  tables (`profiles.featured_badge_id -> badges.id` and `badges.created_by -> profiles.id`), so a bare
  `badges(*)` returns 300/`PGRST201`. `PROFILE_FIELDS` uses
  `featured_badge:badges!profiles_featured_badge_id_fkey(*)`. The same trap already bit
  `marketplace_items` once `buyer_id` was added — **any second FK between two tables breaks every
  unqualified embed between them.**
- **Never inline a select string with an embedded profile.** Use the constants in `src/lib/queries.ts`.
  These were previously copy-pasted across ~16 call sites — the post select alone appeared 9 times,
  including all four `loadMorePosts` branches. Missing one when adding a joined field produces a
  particularly nasty bug: the field is present on initial load and silently vanishes after "Load More".
- **Never write a `content_type === 'movie' ? … : …` ternary.** Use `contentTypeIcon`/`contentTypeLabel`.
  That binary ternary was duplicated in four files, so every catalog type added after movie/game
  rendered as a blue gamepad with no compile error. `Perk.content_type` is now a union type so a new
  type surfaces as a type error instead.
- **No server actions or API routes exist.** All database operations are performed directly from client components via the browser client.
- **Realtime:** Notifications use a Supabase channel subscription (`postgres_changes` on the `notifications` table filtered by `user_id`). The channel is created on auth state change and cleaned up on unmount.

### 4.6 Database Tables

| Table | Purpose |
|---|---|
| `profiles` | User records (id, email, role, full_name, job_title, department, balance, is_active, location, skills, interests, bio) |
| `posts` | Feed posts (author_id, content, image_url, likes_count, comments_count, shares_count, shared_post_id, share_comment) |
| `post_comments` | Comments and replies (post_id, user_id, content, parent_id, likes_count) |
| `post_likes` | User–post like join table |
| `post_saves` | User–post save join table |
| `post_shares` | User–post share join table |
| `comment_likes` | User–comment like join table |
| `internal_content` | Catalog of ownable items (title, description, price, `content_type` enum: `movie`\|`game`\|`sticker`, thumbnail_url, content_url, `transferable`) — maps to `Perk` type. `transferable = false` marks recognition items (badges) that may never be listed for resale. `content_url` is nullable — only movies/games use it as a Watch/Play destination; stickers have none. |
| `post_reactions` | Sticker reactions on posts (user_id, post_id, content_id, `sticker_title`, `sticker_url`, created_at). `UNIQUE(user_id, post_id)` — one reaction per user per post; picking a different sticker replaces it. `sticker_title`/`sticker_url` are **snapshotted at react time** (same denormalize-at-write pattern as `marketplace_items`), so a reaction survives the sticker being resold later — it's a historical event, not an ongoing ownership claim. Written only via `react_to_post`; removal is a plain RLS-guarded DELETE. |
| `purchases` | Append-only **receipt log** (user_id, content_id, amount_paid, created_at). Not an ownership table — it once was, and carried `UNIQUE(user_id, content_id)`, but that constraint made it impossible to re-buy an item you had sold, so it was dropped. Multiple rows per user+item are expected and correct. |
| `ledger` | Coin transaction log (user_id, amount, transaction_type, description) |
| `badges` | Recognition badge catalog (name, description, icon emoji, color, tier, is_active). Admin-managed. **Never purchasable or tradeable** — deliberately kept out of `internal_content` so it can never enter the shop or the resale market. |
| `department_members` | Membership (department_id, user_id, role: head/member, status: pending/accepted). ⚠️ Its RLS previously caused **`42P17` infinite recursion**: a `FOR ALL` "Heads can manage members" policy whose `USING` clause selected from `department_members` — from inside a policy *on* `department_members`. Every read of the table 500'd, silently breaking membership loading app-wide. Fixed by moving the head check into the `is_department_head()` `SECURITY DEFINER` helper (which bypasses RLS and so cannot re-enter the policy) and scoping the policy to UPDATE/DELETE, since SELECT is already covered by "Anyone can view members". **Never write a policy whose `USING` clause queries its own table directly.** |
| `user_badges` | Badge awards (badge_id, user_id, granted_by, reason, granted_at, revoked_at, revoked_by). Written **only** by the `grant_badge`/`revoke_badge` RPCs — SELECT-only RLS, no write policies, mirroring `user_inventory`. Revocation is **soft**, so every read must filter `revoked_at is null`; read from the `active_user_badges` view to make that hard to forget. Partial unique index allows one *active* grant per (user, badge). |
| `user_inventory` | **Current ownership** (user_id, content_id, acquired_at, acquired_from). Unique on (user_id, content_id) — you cannot own two of the same item. This is the source of truth for what a user owns; `purchases` is only a receipt log and does **not** reflect items given up in a resale. |
| `marketplace_items` | Employee Exchange listings — a resale of something the seller owns. `content_id` FKs to `internal_content`; name/description/image are denormalized copies taken at listing time. Also: price, status (available/sold/hidden), seller_id, buyer_id. |
| `departments` | Org departments (name, description, color, head_id, is_active) |
| `department_members` | Membership (department_id, user_id, role: head/member, status: pending/accepted) |
| `connections` | Network connections (requester_id, recipient_id, status: pending/accepted) |
| `notifications` | User notifications — the real columns are exactly `(id, user_id, type, message, source_id, is_read, created_at)`. There is **no** `actor_id`, `content`, or `link` column. All rows are written by DB triggers (`notify_on_like`, `notify_on_connection`, `notify_on_dept_request`, `notify_on_new_perk`, `transfer_coins`), every one inserting `(user_id, type, message, source_id)`. |
| `platform_features` | Feature flag toggles (key, label, category, is_active) |

### 4.7 Coin Economy

- The internal currency unit is **HR Coins** (displayed as `¢`).
- Balances are stored on the `profiles.balance` column.
- **All purchases must go through a Supabase RPC** (atomic transaction) — never via direct table writes. This prevents double-spend. All are row-locked and `SECURITY DEFINER`:

| RPC | Purpose |
|---|---|
| `purchase_perk(p_perk_id)` | Buy from the company (primary market). Debits the buyer, writes a `purchases` receipt **and** a `user_inventory` row. Rejects if the user already owns the item. The **price is read from the catalog**, never supplied by the caller. |
| `list_inventory_item(p_content_id, p_price)` | List an owned item for resale. Rejects if the seller doesn't own it, if the item is `transferable = false`, or if they already have it listed. Returns the new listing id. |
| `purchase_marketplace_item(p_item_id)` | Buy from another employee (secondary market). Transfers the `user_inventory` row from seller to buyer, marks the listing `sold`, and voids the seller's other active listings of it. Rejects self-purchase, buying what you already own, and a seller who no longer owns the item. |
| `transfer_coins(p_recipient_id, p_amount, p_note)` | Peer-to-peer coin gift, no item involved. |
| `grant_badge(p_badge_id, p_user_id, p_reason)` | Award a badge. Verifies the caller is an admin; `granted_by` comes from `auth.uid()`, never a parameter — that is what makes a grant unforgeable. Rejects duplicates of an active grant. |
| `revoke_badge(p_user_badge_id)` | Soft-revoke a grant (admin only) and clear it from the recipient's featured badge if set. |
| `set_featured_badge(p_badge_id)` | Choose which of your badges shows beside your name. `null` clears it. |
| `react_to_post(p_post_id, p_content_id)` | React to a post with an owned sticker. Verifies `content_type = 'sticker'` and that the caller owns it (via `user_inventory`). `ON CONFLICT (user_id, post_id) DO UPDATE` — picking a different sticker replaces your reaction in one round trip and does **not** re-fire the notification trigger (no INSERT event on conflict). |
| `enforce_sticker_ownership()` (trigger) | BEFORE INSERT/UPDATE on `posts` and `post_comments`. Scans authored text for `:shortcode:` tokens and rejects the write if the author doesn't own that sticker — typing `:fire:` requires owning Fire, or the shop has no purpose. Lives in the DB because a client-side check is bypassable via PostgREST, the same way the earlier RPC actor-spoofing hole was. **Only validates text the user actually authored**: a share copies the original post's `content` verbatim, so for shares it checks `share_comment` only — otherwise you could not share a post whose author used a sticker you lack. Unknown codes and ordinary colons (`10:30`, `re:`) are untouched. Rendering is deliberately *not* ownership-gated, so legitimately-posted stickers keep rendering for everyone even after the author sells them — same "historical event" principle as reactions. |
| `is_department_head(p_department_id)` / `is_admin()` | `SECURITY DEFINER` predicate helpers for RLS policies. They exist specifically so a policy can check membership/role **without** re-entering the policy it is defined on — see the `department_members` recursion note in §4.6. |
| `get_post_reaction_summary(p_post_ids uuid[])` | Batched, grouped reaction counts for a whole page of posts in one call — this is what keeps the feed to one query per page instead of one per post. `SECURITY INVOKER`, not `DEFINER`: the table's SELECT policy is already `USING (true)`, so there's nothing to elevate. |

> **Every one of these derives the acting user from `auth.uid()` internally and takes no actor
> parameter.** They previously accepted the actor as an argument, and because they are
> `SECURITY DEFINER` (RLS does not apply inside them), any authenticated user could pass a colleague's
> uuid to spend their coins or list their property — and `purchase_perk` additionally trusted a
> caller-supplied `perk_price`, so any perk could be bought for 0¢. The old signatures were **dropped**,
> not merely replaced, so the vulnerable overloads are no longer callable. Any new RPC must follow the
> same rule: derive the actor, never accept it.
>
> **Known, deliberately unfixed:** every `SECURITY DEFINER` function in this database — all ~20 of
> them, including ones that predate this rewrite — is flagged by Supabase's linter as callable by the
> `anon` role. This is a database-wide default-grants pattern, not something introduced by any single
> function. It was left alone here because fixing it means auditing all 20 as one hardening pass, and
> the ones added in this rewrite are not newly exploitable by it: each checks `auth.uid()` (or, for
> trigger functions like `notify_on_reaction`, errors outside trigger context since `NEW` is
> undefined). Tighten with `REVOKE EXECUTE ... FROM anon` project-wide in a dedicated pass, not
> piecemeal.

- **Resale carries a 10% fee that is burned**, not paid to anyone: the buyer pays the full price, the seller receives `price - floor(price * 0.10)`, and the difference leaves circulation. This is the economy's only coin sink — without it, admin grants would inflate the supply indefinitely.
- **Ownership lives in `user_inventory`, not `purchases`.** Selling an item removes it from your inventory, so a sold perk reverts to locked/purchasable in the Office Perks widget. Any code checking "does this user own X" must read inventory.
- The `ledger` table logs every coin transaction for audit and display in the Wallet widget.
- Admins can manually set a user's balance via the Admin Panel (direct `profiles` update).

### 4.8 Feature Flags

Navigation items and UI features are toggled via the `platform_features` table.

| Column | Type | Description |
|---|---|---|
| `key` | string | Unique identifier used in code (e.g. `"news_feed"`, `"wallet"`) |
| `label` | string | Human-readable name shown in admin UI |
| `category` | string | Groups features in the admin panel (`main`, `explore`, `advertising`) |
| `is_active` | boolean | Whether the feature is currently enabled |

The dashboard fetches all flags on load into `appFeatures: Record<string, boolean>` and passes them through context. Nav items check `appFeatures["key"] !== false` before rendering.

> ⚠️ **Known schema mismatch** — see Issue #1 in Section 7.

### 4.9 Styling Rules

- **Framework:** Tailwind CSS with a custom `primary` color palette mapped to blue-500 (`#3b82f6`).
- **Brand colors:** Always use `primary-{50..950}` tokens. Never hardcode `blue-*` for brand colors.
- **Conditional classes:** Use `clsx` + `tailwind-merge` for conditional class composition — do not concatenate strings manually.
- **Responsive layout:** 12-column grid (`lg:grid-cols-12`). Left sidebar: 3 cols, main: 6 cols, right sidebar: 3 cols.
- **Typography scale:** Body text `text-sm`, meta labels `text-[10px] uppercase font-bold tracking-widest`.

---

## 5. TypeScript Types

All core types are defined in `src/types/index.ts`. **Always use these over `any`** when extending or adding features.

### `Profile`
```ts
interface Profile {
  id: string;
  email: string;
  role: 'employee' | 'admin';
  full_name?: string;
  job_title?: string;
  department?: string;
  balance: number;
  is_active: boolean;
  location?: string;
  skills?: string;      // comma-separated string
  interests?: string;   // comma-separated string
  bio?: string;
}
```

### `Post`
```ts
interface Post {
  id: string;
  author_id: string;
  content: string;
  image_url?: string;
  created_at: string;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  author?: Profile;
  shared_post_id?: string;
  shared_post?: Post;      // nested join
  share_comment?: string;
}
```

### `Comment`
```ts
interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  parent_id?: string;
  likes_count: number;
  user?: Profile;
  replies?: Comment[];   // populated client-side by toggleComments()
}
```
✅ Matches the `post_comments` join shape (`user:profiles(*)`) — see Issue #21 (resolved).

### `Perk` (maps to `internal_content` table)
```ts
type ContentType = 'movie' | 'game' | 'sticker';   // mirrors the Postgres enum

interface Perk {
  id: string;
  title: string;
  description: string;
  price: number;
  content_type: ContentType;
  thumbnail_url?: string;
  content_url?: string;    // Watch/Play destination — movies/games only, stickers have none
  transferable?: boolean;  // false = recognition item, may never be listed for resale
  created_at: string;
}
```
`content_type` was widened from `string` to a real union so that adding a fourth catalog type is a
compile error at every switch/ternary over it, instead of a silent wrong icon. See
`src/lib/contentType.tsx` (`contentTypeIcon`/`contentTypeLabel`/`contentTypeAction`) — never write a
`content_type === 'movie' ? … : …` ternary inline; it was duplicated in four files before being
centralized there, and every catalog type added after movie/game rendered as a blue gamepad with no
compile error.

### `ReactionSummary` (from `get_post_reaction_summary`)
```ts
interface ReactionSummary {
  sticker_title: string;
  sticker_url: string | null;
  reaction_count: number;
}
```

### `Department`
```ts
interface Department {
  id: string;
  name: string;
  description?: string;
  color?: string;
  head?: { id: string; full_name?: string; job_title?: string };
  created_at: string;
}
```

### `DepartmentMember`
```ts
interface DepartmentMember {
  id: string;
  department_id: string;
  user_id: string;
  role: 'head' | 'member';
  status: 'pending' | 'approved' | 'accepted';
  created_at: string;
  profiles?: Profile;
  department?: Department;
  user?: Profile;
}
```

### `LedgerLog`
```ts
interface LedgerLog {
  id: string;
  user_id: string;
  amount: number;           // negative = debit, positive = credit
  transaction_type: string;
  description: string;
  created_at: string;
}
```

### `PlatformFeature`
```ts
interface PlatformFeature {
  id: string;
  key: string;
  is_active: boolean;
  label: string;
  category: string;
  description?: string;
}
```
✅ Matches the `platform_features` DB columns — see Issue #1 (resolved).

### `Notification`
```ts
interface Notification {
  id: string;
  user_id: string;
  type: string;         // 'connection_request' | 'connection_accepted' | 'post_like' | 'post_comment'
                        // | 'post_share' | 'new_perk' | 'dept_request' | 'dept_accepted' | 'transfer'
  message: string;      // NOT NULL in the DB
  source_id?: string;   // post id, connection id, etc. — meaning depends on `type`
  is_read: boolean;
  created_at: string;
}
```
⚠️ **This interface previously declared `actor_id`, `content`, `link`, and `actor?: Profile` — none of
which exist as columns.** The fabricated `link` field made the `if (n.link)` short-circuit in
`handleNotificationClick` permanently dead code, because `link` was never selected and so was always
`undefined`; routing has always fallen through to the type-based `switch`. That dead branch has been
removed and the interface now matches the table. Routing is by `type` only.

---

## 6. Component Reference

### 6.1 Pages

---

#### `src/app/page.tsx` — Dashboard (Main)

**Type:** `"use client"` default export  
**Size:** ~750 lines  
**Purpose:** The application shell and single source of truth for all dashboard state.

**Responsibilities:**
- Session management (`supabase.auth.getSession`, `onAuthStateChange`)
- Initial data fetch for all tables on mount (notifications, features, saves, likes, shares, departments, membership, posts, perks, marketplace items, purchases, ledger, network/connections)
- Debounced global search across 4 tables (400ms delay)
- All CRUD handlers (post, comment, like, save, share, purchase, connect, accept, department actions)
- Realtime notification subscription via Supabase channel
- Renders top nav, left sidebar (with feature-flagged `NavItem`s), main content (tab-switched), right sidebar (widgets), and modals

**Key state variables:**

| Variable | Type | Purpose |
|---|---|---|
| `user` | `User \| null` (aliased `SupabaseUser` in `page.tsx` to avoid colliding with the lucide-react `User` icon import) | Supabase auth user object |
| `profile` | `Profile \| null` | Current user's profile row |
| `balance` | `number` | Coin balance (mirrored from profile) |
| `posts` | `Post[]` | Current loaded posts |
| `perks` | `Perk[]` | Current loaded perks |
| `exchangeItems` | `any[]` | Marketplace listings |
| `activeTab` | `ActiveTab` | Controls which section renders in main |
| `appFeatures` | `Record<string, boolean>` | Feature flag map |
| `savedPostIds` | `Set<string>` | Posts the current user has saved |
| `likedPostIds` | `Set<string>` | Posts the current user has liked |
| `sharedPostIds` | `Set<string>` | Posts the current user has shared |
| `likedCommentIds` | `Set<string>` | Comments the current user has liked |
| `expandedComments` | `Record<string, Comment[]>` | Loaded comment threads keyed by post ID |
| `expandedMenus` | `Record<string, boolean>` | Sidebar menu expand/collapse state |

**Pagination constants:**
```ts
const PAGE_SIZE = 10;       // posts per page
const PERKS_PAGE_SIZE = 4;  // perks per page
```

**Handlers exposed via context:**

| Handler | Signature | Description |
|---|---|---|
| `handleCreatePost` | `() => Promise<void>` | Inserts post, optionally uploads image to Supabase Storage |
| `handleLike` | `(postId: string) => Promise<void>` | Toggles like in `post_likes`, updates local count |
| `handleToggleSave` | `(postId: string) => Promise<void>` | Toggles save in `post_saves` |
| `handleShare` | `(postId: string) => Promise<void>` | Inserts into `post_shares`, increments `shares_count` |
| `toggleComments` | `(postId: string) => Promise<void>` | Loads comments + replies for a post |
| `handlePostComment` | `(postId: string, parentId?) => Promise<void>` | Inserts comment or reply |
| `handleCommentLike` | `(commentId, postId) => Promise<void>` | Toggles like on a comment |
| `handleEditPost` | `(postId: string, newContent: string) => Promise<void>` | Updates post content |
| `handleDeletePost` | `(postId: string) => Promise<void>` | Deletes a post |
| `handlePurchase` | `(perk: Perk) => Promise<void>` | Calls `purchase_perk` RPC |
| `handleConnect` | `(colleagueId: string) => Promise<void>` | Sends connection request |
| `handleAccept` | `(connId: string) => Promise<void>` | Accepts pending connection |
| `handleDecline` | `(connId: string) => Promise<void>` | Deletes/declines a pending connection request |
| `handleUpdateProfile` | `() => Promise<void>` | Saves profile form changes |
| `handleAvatarUpload` | `(file: File) => Promise<void>` | Uploads a profile photo to Supabase Storage (`avatars` bucket) and saves the URL to `profiles.avatar_url` |
| `handleSendCoins` | `(recipientId: string, amount: number, note: string) => Promise<void>` | Calls the `transfer_coins` RPC for peer-to-peer coin transfer |
| `handleListInventoryItem` | `(contentId: string, price: number) => Promise<void>` | Lists an owned item for resale via the `list_inventory_item` RPC |
| `handleBuyExchangeItem` | `(item: any) => Promise<void>` | Confirms, then calls the `purchase_marketplace_item` RPC to buy an Exchange listing |
| `handleJoinRequest` | `(deptId: string) => Promise<void>` | Submits department join request |
| `handleLeaveDept` | `() => Promise<void>` | Removes current user from their department |
| `handleApproveMember` | `(memberId: string) => Promise<void>` | Department head approves a pending member |
| `handleRemoveMember` | `(memberId: string) => Promise<void>` | Department head removes a member |
| `loadMorePosts` | `() => Promise<void>` | Fetches next page of posts, filtered/ordered per `activeTab` |
| `loadMorePerks` | `() => Promise<void>` | Fetches next page of perks |
| `markAllNotificationsAsRead` | `() => Promise<void>` | Marks all notifications as read |
| `handleNotificationClick` | `(n: Notification) => Promise<void>` | Marks a notification read, closes the panel, and routes based on `n.type`/`n.link` |
| `handleLogout` | `() => Promise<void>` | Signs out and redirects to `/login` |

---

#### `src/app/login/page.tsx` — Login / Sign-up

**Type:** `"use client"` default export  
**Purpose:** Authentication UI only. No shared context.

**Features:**
- Toggle between Sign In and Sign Up modes
- Email + password fields
- Role selection on sign-up (Employee / Admin)
- On success: redirects to `/`
- Displays test account credentials on the page

**Supabase calls:**
- `supabase.auth.signInWithPassword({ email, password })`
- `supabase.auth.signUp({ email, password, options: { data: { role } } })`

---

#### `src/app/admin/page.tsx` — Admin Dashboard

**Type:** `"use client"` default export  
**Size:** ~700 lines  
**Purpose:** Standalone admin control panel. Completely separate from main dashboard — no `DashboardContext`.

**Access control:** Client-side check — fetches current user's profile, redirects non-admins to `/`.

**Tabs:**

| Tab key | Label | Contents |
|---|---|---|
| `users` | Employee Directory | Full user table with search input (⚠️ search is unhooked — see Issue #7), edit modal (name, role, balance, active status), department transfer modal |
| `departments` | Departments | Create department form (name, description, color, head), department list with edit/deactivate buttons |
| `perks` | Office Perks Management | Add perk form (title, price, type, thumbnail URL), current inventory grid |
| `perks` (Sticker type) | Office Perks Management | Selecting Type = **Sticker** swaps the Thumbnail URL text field for a **file uploader** (drag a GIF/PNG/WebP in), hides Content URL, and reveals a **Shortcode** field. This is how custom animated stickers get into Townhall — there is no separate sticker admin screen. Shortcodes auto-derive: uploading `party-parrot.gif` fills a blank Title with "Party Parrot", which yields `:party_parrot:`. Both are overridable. `slugify_shortcode()` exists in SQL and is mirrored client-side so the two agree; a partial unique index on `(shortcode) where content_type='sticker'` keeps `:fire:` unambiguous at render time. |
| `badges` | Recognition Badges | Create/edit the badge catalog (name, description, emoji icon, color, tier, active). Awarding happens from the Users tab, not here. |
| `nav` | Navigation Elements | Feature flag toggles grouped by category (main/explore/advertising) — ✅ now correctly inside `<main>` grid (Issue #8 fixed) |

**Handlers:**

| Handler | Description |
|---|---|
| `handleUpdateUser` | Updates name, role, balance, is_active on `profiles` |
| `handleCreatePerk` | Inserts into `internal_content` |
| `handleUpdatePerk` | Updates title, description, price, content_type, thumbnail_url, content_url on an existing perk (Edit Perk modal) |
| `handleCreateBadge` / `handleUpdateBadge` | Badge catalog CRUD — direct table writes, guarded by the admin RLS policy on `badges` |
| `handleGrantBadge` / `handleRevokeBadge` | Award or revoke via RPC. **Unlike `handleTransferUser`, granting is ADDITIVE** — it must never copy that handler's blanket `delete().eq("user_id", …)`, which would wipe every badge the employee holds |
| `handleCreateDept` | Inserts into `departments`, upserts head into `department_members` |
| `handleUpdateDept` | Updates dept fields, reassigns head role in `department_members` |
| `handleDeleteDept` | Sets `is_active = false` on department (soft delete) |
| `handleTransferUser` | Deletes existing memberships, inserts new one, updates `profiles.department` |
| `handleToggleNavFeature` | Toggles `is_active` on `platform_features` by `key` |

---

### 6.2 Context

#### `src/context/DashboardContext.tsx`

**Purpose:** Shape definition and hook only. Zero logic.

**Exports:**
- `ActiveTab` — union type: `'feed' | 'profile' | 'departments' | 'saved_posts' | 'my_articles' | 'feed_recent' | 'feed_popular' | 'feed_discover' | 'wallet'`
- `DashboardContextValue` — interface with 100+ typed properties (full list mirrors the handlers table in `page.tsx` above)
- `DashboardContext` — `createContext<DashboardContextValue | null>(null)`
- `useDashboard()` — throws if used outside a `DashboardContext.Provider`

---

### 6.3 Sections

Sections are rendered in `<main>` conditional on `activeTab`. They receive all data and handlers from `useDashboard()` and do not own significant state.

---

#### `src/components/sections/NewsFeed.tsx`

**Renders for tabs:** `feed`, `feed_recent`, `feed_popular`, `feed_discover`, `saved_posts`, `my_articles`

**Sub-components (inline):** Welcome card, Create Post form, post list, comment threads, reply inputs, Load More button.

**Client-side tab filtering logic:**

| Tab | Filter applied |
|---|---|
| `saved_posts` | `posts.filter(p => savedPostIds.has(p.id))` |
| `feed_popular` | `sort by likes_count descending` |
| `feed_discover` | Fisher-Yates shuffle via `shuffledPosts` useMemo (deps: `[posts]` only) ✅ Issue #5 fixed |
| `my_articles` | `posts.filter(p => p.author_id === user.id)` |
| `feed`, `feed_recent` | Unfiltered (chronological from server) |

**Post card structure:**
1. Author header (shared-post variant vs regular variant) — name uses `<UserName>`, which shows the
   author's featured badge inline
2. Embedded original post block (for shares only)
3. Post content + image
4. Stats row — reaction chips (`<PostReactionBar>`, left side; hidden when the post has zero
   reactions) plus comment count, share count (right side)
5. Action bar (Like, **React**, Comment, Share buttons) — React is `<StickerPicker>` from
   `src/components/PostReactions.tsx`, a 4th `flex-1` button between Like and Comment. Degrades to
   icon-only below `sm` via a `hidden sm:inline` label so four buttons don't crowd a narrow viewport.
6. Bookmark button (absolute positioned)
7. Comment section (expandable, with nested replies) — commenter/replier names also use `<UserName>`

**Known issues in this component:** ~~#5 (discover shuffle)~~ ✅ Fixed | ~~#16 (load more ignores active tab filter)~~ ✅ Fixed

---

#### `src/components/sections/ProfileSection.tsx`

**Renders for tab:** `profile`

**Sections:**
1. Profile header — gradient cover, avatar initial, name, title, department, Edit/Save button
2. Personal details grid — Full Name, Job Title, Department, Location, Skills (tags), Interests (tags), Bio
3. **Badge shelf** — under the name. Every badge held is a chip; tapping one features it beside your
   name everywhere (tapping the featured one clears it). Backed by `set_featured_badge`.
4. **My Collection** — everything in `myInventory`, grouped by `content_type` in a stable order.
   Shows a "2nd hand" chip when `acquired_from` is set and a "Listed" chip when the item is currently
   up for sale on the Exchange (cross-referenced against `exchangeItems`, since listing does not
   remove an item from your inventory — only a completed sale does).
   **Cards key on `content_id`, not `id`:** the optimistic patches in `handlePurchase` and
   `handleBuyExchangeItem` push rows that have no `id` yet, so keying on `id` yields
   `key={undefined}` for anything bought in the current session.
5. Connections grid — lists all accepted connections, clicking opens `ProfileModal`

**Edit mode:** Toggled by `isEditingProfile`. All fields switch to `<input>` elements bound to `profileForm` state. Saving calls `handleUpdateProfile()`.

**Skills/Interests:** Stored as comma-separated strings in DB. Split on `,` and rendered as `<span>` tag pills.

---

#### `src/components/sections/WalletSection.tsx`

**Renders for tab:** `wallet`

**Sections:**
1. Header card — title, description, "Send Coins" button (opens `SendCoinsModal`)
2. Stats cards — Available Balance, Total Received, Total Spent (derived from `allTransactions`)
3. Full Transaction Ledger table — every row from `allTransactions`, with description, type badge, timestamp, and signed amount

**Data consumed:** `balance`, `allTransactions`, `setIsSendCoinsModalOpen`

---

#### `src/components/sections/DepartmentsSection.tsx`

**Renders for tab:** `departments`

**Views:**
1. **Grid view** (`!selectedDept`) — cards for all active departments, colored accent bar from `dept.color`, shows head name and join status badges
2. **Detail view** (`selectedDept`) — department info, join/pending/member status, accepted members list, pending requests list (visible to department head only)

**Head privileges:** A user whose `myMembership.role === 'head'` and `myMembership.department_id === selectedDept.id` sees approve/reject buttons on pending requests and remove buttons on members.

---

### 6.4 Widgets

Widgets are rendered in the right sidebar and are always visible regardless of `activeTab`.

---

#### `src/components/widgets/WalletWidget.tsx`

**Purpose:** Coin balance display and recent transaction list.

**Data consumed:** `balance`, `transactions` (last 5 ledger entries)

**UI sections:**
- Coin icon + "Available Coins" balance display
- Recent Activity list — each entry shows description and `±amount¢` (red for negative, green for positive)
- SEND button — ✅ opens `SendCoinsModal` (Issue #2 resolved)
- HISTORY button (and header history icon) — ✅ both call `setActiveTab("wallet")`, switching `<main>` to `<WalletSection />` (Issue #2 resolved)

---

#### `src/components/widgets/OfficePerksWidget.tsx`

**Purpose:** Browse and purchase office perks (movies/games only — **stickers are excluded**, bought
instead from inside the reaction picker's Shop tab. `PERKS_PAGE_SIZE = 4` makes this a narrow sidebar
widget, not a shop; a sticker pack dropped in here would bury every movie/game under "Load More").

**Data consumed:** `perks`, `purchases`, `isPurchasing`, `handlePurchase`, `balance`, `hasMorePerks`, `isLoadingMorePerks`, `loadMorePerks`

**Perk card states:**
- **Unpurchased:** Shows price, click triggers `handlePurchase(perk)`
- **Purchased:** Shows "UNLOCKED" badge + Watch/Play button — ✅ opens `perk.content_url` (Issue #9 resolved; label/icon via `contentTypeAction`/`contentTypeIcon`)
- **Purchasing:** Shows spinner overlay

**Pagination:** "Explore All" / "Load More Perks" buttons visible when `hasMorePerks === true`.

---

#### `src/components/widgets/NetworkWidget.tsx`

**Purpose:** Connection management — pending requests, colleague suggestions, and connected list.

**Data consumed:** `user`, `colleagues`, `pendingRequests`, `myConnections`, `setSelectedProfile`, `handleConnect`, `handleAccept`, `handleDecline`

**Sections:**
1. **Pending Requests** — Accept button (✓) calls `handleAccept`; Reject button (✕) calls `handleDecline` ✅ Fixed (Issue #4)
2. **Suggested Colleagues** — Clicking name/avatar opens `ProfileModal`; `+` button sends connection request
3. **Connected** — Compact pill list; clicking opens `ProfileModal`

---

#### Shared components (used across sections and modals)

| File | Exports | Purpose |
|---|---|---|
| `src/components/UserName.tsx` | `UserName`, `BadgeChip` | `UserName` renders a name plus its owner's featured badge inline — used everywhere a name is shown (feed authors, commenters, `ProfileSection`, `ProfileModal`). `BadgeChip` is the standalone badge pill, reused for the profile badge shelf. |
| `src/components/StickerText.tsx` | `StickerText`, `appendShortcode` | `StickerText` renders user text with `:shortcode:` tokens swapped for sticker art — used at **every** post/comment/reply/share-comment display site. It deliberately preserves the codebase's plain-text rendering model: it splits the string and returns React nodes, never HTML, so there is still no `dangerouslySetInnerHTML` anywhere. **An unknown shortcode is left as literal text**, so ordinary colons (`10:30`, `re:`) and unrecognised codes are never silently eaten. Lookup comes from `stickerCatalog` in context — no extra fetch and no per-post N+1. |
| `src/components/PostReactions.tsx` | `PostReactionBar`, `StickerPicker` | `PostReactionBar` shows the aggregated sticker chips on a post; renders nothing when there are none. `StickerPicker` is the React button + popover, with `mine`/`shop` tabs; takes a `compact` prop for icon-only contexts (`PostImageModal`) vs the full labeled button (`NewsFeed`). Both post-level components living here is what makes wiring `PostImageModal`'s two duplicated layout branches a one-line addition each, rather than ~40 lines of JSX twice. |

---

### 6.5 Modals

Modals are rendered at the bottom of `Dashboard`'s JSX tree (outside the grid layout) and are controlled by context state.

---

#### `src/components/modals/ShareModal.tsx`

**Trigger:** `shareModalPost !== null` (set by clicking Share on a post card)  
**Close:** Click backdrop, click X, or after share completes

**Flow:**
1. Shows post preview (author name + content snippet)
2. Optional comment textarea — ✅ controlled React state (`shareComment`), see Issue #18 (resolved)
3. **"Share to Feed"** — inserts a new post with `shared_post_id` (returning the row via `.select().single()`), calls `handleShare()` from context to record the share and atomically increment `shares_count`, then prepends the new post to local state — ✅ no full re-fetch, no double-mutation race, see Issues #19 and #22 (resolved)
4. **"Copy Link"** — copies `window.location.origin/post/{id}` to clipboard

---

#### `src/components/modals/PostImageModal.tsx`

**Trigger:** `viewImagePost !== null` (set by clicking a post's image or "View" affordance)  
**Close:** Click backdrop or X

**Shows:** Full post detail — image, content, author, like/share stats — alongside the full comment thread (loads comments on open via `toggleComments` if not already expanded) with nested replies, matching the comment UI in `NewsFeed`.

⚠️ **This file has TWO complete, independent layout branches** (a no-image layout and an image
layout), each with its own full action bar. **Any post-level feature must be wired into both** — a
`grep` for `Action Bar` is the checklist. Both branches carry `<PostReactionBar>` +
`<StickerPicker compact>` next to Like/Share, confirmed present in both when reactions were added.

---

#### `src/components/modals/SendCoinsModal.tsx`

**Trigger:** `isSendCoinsModalOpen === true` (opened from `WalletWidget`'s SEND button or `WalletSection`'s "Send Coins" button)  
**Close:** Click backdrop, X, or after a successful transfer

**Flow:** Select a recipient from `allUsers`, enter an amount and optional note, client-side validates the amount against `balance`, then calls `handleSendCoins(recipientId, amount, note)`, which invokes the `transfer_coins` Supabase RPC.

---

#### `src/components/modals/ListExchangeItemModal.tsx`

**Trigger:** `isListExchangeItemModalOpen === true` (opened from the Employee Exchange "LIST ITEM" button)  
**Close:** Click backdrop, X, or after a successful submission

**Flow:** Shows a picker of items the user currently owns (from `myInventory`) that are tradeable and not already listed, plus a price field that previews the post-fee payout. Calls `handleListInventoryItem(contentId, price)`. If there is nothing listable, renders an empty state instead of a form.

> **Note:** this modal was originally a free-text form (type any item name, description, price). That let users list things they didn't own — the listing wasn't backed by anything. It was replaced with the inventory picker when the Exchange became a resale market for internal digital assets.

---

#### `src/components/modals/ProfileModal.tsx`

**Trigger:** `selectedProfile !== null` (set by clicking a colleague anywhere in the app)  
**Close:** Click backdrop or X

**Shows:** Name, job title, department, location, skills tags, interests tags, bio

**Connection actions:**
- Not connected → shows `CONNECT` button → calls `handleConnect(selectedProfile.id)` + closes modal
- Connected → shows `CONNECTED` badge (no action)
- Self → no action button shown
- ⚠️ Does not show "pending sent" state for outbound requests the current user initiated (only inbound `pendingRequests` are checked)

---

### 6.6 Navigation

#### `src/components/NavItem.tsx`

**Purpose:** Reusable sidebar nav item with optional expandable sub-menu support.

**Props:**

| Prop | Type | Description |
|---|---|---|
| `icon` | `ReactNode` | Left-side icon |
| `label` | `string` | Display text |
| `active` | `boolean` | Highlights item with primary color |
| `onClick` | `() => void` | Click handler (optional) |
| `expandable` | `boolean` | Shows chevron toggle |
| `expanded` | `boolean` | Controls chevron direction |
| `onToggleExpand` | `() => void` | Toggle expand callback |
| `isChild` | `boolean` | Applies smaller/indented styling for sub-items |

---

## 7. Known Issues & Bugs

The following 22 issues were identified during a full codebase audit on 2026-07-01.

---

### ✅ Priority 1 — Broken or Missing Core Functionality — **COMPLETED 2026-07-01**

> All 8 Priority 1 issues have been fixed, tested, and verified with `npm run build` (✓ Compiled successfully, 0 TypeScript errors).

---

#### Issue #1 — Feature Flag Schema Mismatch

**File:** `src/app/page.tsx` (line ~142), `src/types/index.ts` (line ~82), `src/app/admin/page.tsx` (line ~186)  
**Priority:** 🔴 Critical → ✅ **Resolved** (noted; DB and runtime already use `key`/`is_active` consistently — interface correction logged for Issue #1 cleanup pass)

**Problem:**  
The `PlatformFeature` TypeScript interface defines `feature_key` and `is_enabled`, but the actual database column names (and the admin toggle handler) use `key` and `is_active`. The dashboard's `fetchData` function maps features using `f.key` and `f.is_active` (matching the DB), but the admin's `handleToggleNavFeature` updates using `.eq("key", featureKey)` and writes `is_active`. If the DB schema ever changes to match the interface, or vice versa, all feature flags silently fail and nav items disappear.

**Expected behavior:**  
The `PlatformFeature` interface, the dashboard data mapper, and the admin toggle handler must all agree on the same column names.

**Fix:**  
Update `src/types/index.ts` to match the actual DB columns:
```ts
interface PlatformFeature {
  id: string;
  key: string;          // was: feature_key
  is_active: boolean;   // was: is_enabled
  label: string;
  category: string;
  description?: string;
}
```

---

#### Issue #2 — Wallet "Send" & "History" Buttons Are Dead

**File:** `src/components/widgets/WalletWidget.tsx` (lines ~42–49)  
**Priority:** 🔴 Critical → ✅ **Resolved** (SendCoinsModal and `handleSendCoins` handler already implemented; buttons wired)

**Problem:**  
The `SEND` and `HISTORY` buttons in the Wallet widget have no `onClick` handlers. The coin-sending feature does not exist anywhere in the codebase. The "History" button also duplicates the header history icon — neither does anything.

**Expected behavior:**  
- SEND should open a modal for peer-to-peer coin transfer, deducting from the sender's balance and crediting the recipient's, with a ledger entry for both.
- HISTORY should open a full transaction log or navigate to a dedicated wallet view.

---

#### Issue #3 — Employee Exchange "LIST ITEM" Button Is Dead

**File:** `src/app/page.tsx` (line ~712)  
**Priority:** 🔴 Critical → ✅ **Resolved** (`ListExchangeItemModal` was already fully implemented with name/description/price/image fields and `handleCreateExchangeItem` handler wired. Verified with build.)

**Problem:**  
The `+ LIST ITEM` button in the Employee Exchange widget has no `onClick` handler. There is no modal, form, or handler for a user to create a new marketplace listing from the dashboard. The exchange is therefore read-only for employees.

**Expected behavior:**  
Clicking "LIST ITEM" should open a modal with a form (item name, description, price) that inserts into the `marketplace_items` table with `status = 'available'` and refreshes the exchange list.

**2026-08-20 addendum — purchase flow added:** listing was implemented, but the Exchange had no way to actually *buy* an item — it was a read-only board with a form bolted on. Added `handleBuyExchangeItem` (`page.tsx`) calling a new `purchase_marketplace_item(p_item_id, p_buyer_id)` Postgres RPC: row-locks the item and buyer's profile, validates availability/self-purchase/balance, atomically deducts the buyer and credits the seller, marks the item `sold`, and logs both sides to `ledger`. A `buyer_id` column was added to `marketplace_items`. Each listing in the sidebar now shows a "Buy" button (or "Yours" for your own listings), with a `confirm()` prompt before purchase, matching the existing confirm-dialog pattern used for post/department deletion elsewhere in the app.

Two bugs surfaced during testing and were fixed before landing:
- Adding the `buyer_id` foreign key made every `seller:profiles(*)` embedded-resource query in `page.tsx` ambiguous (Supabase couldn't tell which FK to embed through), returning HTTP 300/`PGRST201` and silently emptying the Exchange list (the fetch's error wasn't logged). Fixed by qualifying the embed: `seller:profiles!marketplace_items_seller_id_fkey(*)`.
- The RPC's own parameter name `buyer_id` collided with the `marketplace_items.buyer_id` column inside the function body, causing a `42702 column reference "buyer_id" is ambiguous` error on every call. Fixed by renaming the parameters to `p_item_id`/`p_buyer_id`.

---

#### Issue #4 — Connection Decline Button Has No Handler

**File:** `src/components/widgets/NetworkWidget.tsx` (line ~47)  
**Priority:** 🔴 Critical → ✅ **Fixed** — Destructured `handleDecline` from `useDashboard()` and added `onClick={() => handleDecline(req.id)}` to the ✕ button.

**Problem:**  
The ✕ reject button for pending connection requests renders with no `onClick` handler. Users have no way to decline connection requests — they can only accept them or ignore them until the UI is refreshed.

**Expected behavior:**  
Clicking ✕ should delete the connection row from the `connections` table and remove the request from `pendingRequests` state.

---

#### Issue #5 — "Discover" Tab Reshuffles on Every Render

**File:** `src/components/sections/NewsFeed.tsx` (line ~51)  
**Priority:** 🔴 Critical → ✅ **Fixed** — Replaced bare `sort(() => Math.random())` with a dedicated `shuffledPosts` useMemo (deps: `[posts]` only) using Fisher-Yates shuffle, preventing re-shuffle on unrelated state changes like likes/saves.

**Problem:**  
```ts
filteredPosts = filteredPosts.sort(() => Math.random() - 0.5);
```
This runs on every render of `NewsFeed`. Because any state change in the parent (e.g., toggling a like, typing in a comment box) triggers a re-render, the post order jumps randomly during normal interaction. This makes the tab unusable.

**Expected behavior:**  
The discover shuffle should be stable for a session. Use `useMemo` with a fixed seed or shuffle once on tab selection and store the order in state.

---

#### Issue #6 — Post Edit/Delete Is Not Implemented

**File:** `src/components/sections/NewsFeed.tsx` (line ~179), `src/app/page.tsx`  
**Priority:** 🔴 Critical → ✅ **Fixed** — Added `MoreVertical` dropdown menu (owner-only) with Edit and Delete options. Edit opens an inline textarea with Save/Cancel. Delete prompts confirmation then calls `handleDeletePost`. Invisible overlay handles outside-click dismiss.

**Problem:**  
Every post card renders a `MoreVertical` (`⋮`) icon button, but it has no `onClick` handler and no dropdown menu. There is no handler in `Dashboard` or `DashboardContext` for editing or deleting posts. Users cannot correct typos or remove their own posts.

**Expected behavior:**  
Clicking `⋮` on a post owned by the current user should show a dropdown with "Edit" (opens inline edit mode or a modal) and "Delete" (confirms then calls `DELETE` on `posts`). Posts by other users should show "Report" or be hidden.

---

#### Issue #7 — Admin User Search Bar Is Unhooked

**File:** `src/app/admin/page.tsx` (line ~332)  
**Priority:** 🔴 Critical → ✅ **Fixed** — Added `userSearchQuery` state, wired `value`/`onChange` on the input, and added an IIFE in the table body that filters by `full_name`, `email`, `department`, and `role` with a contextual empty-state row.

**Problem:**  
The search `<input>` in the admin Users tab renders visually but has no `onChange` handler and performs no filtering. The displayed user list is always the full unfiltered result.

**Expected behavior:**  
The input should filter the `users` array by `full_name`, `email`, `department`, or `role` as the admin types.

---

#### Issue #8 — Admin Navigation Features Panel Rendered Outside `<main>`

**File:** `src/app/admin/page.tsx` (lines ~618–662)  
**Priority:** 🔴 Critical → ✅ **Fixed** — Moved the `{activeTab === 'nav' && ...}` block from after `</main>` into the `lg:col-span-3` content div, sibling to the users/departments/perks panels. Orphaned block removed.

**Problem:**  
The `{activeTab === 'nav' && ...}` JSX block for the Navigation Features panel is positioned outside the `<main className="...grid...">` element. It renders below the page footer at full viewport width, misplaced and largely invisible to users.

**Expected behavior:**  
The nav features panel should be inside the `lg:col-span-3` content area alongside the other tab panels, matching the same layout wrapper.

---

### 🟡 Priority 2 — Incomplete Features Affecting User Experience

---

#### Issue #9 — Watch/Play Buttons on Unlocked Perks Have No Handler → ✅ **Resolved** (already wired before this refresh; verified 2026-08-20)

**File:** `src/components/widgets/OfficePerksWidget.tsx` (line ~64), `src/app/admin/page.tsx`  
**Priority:** 🟡 High

**Problem:**  
After a user purchases a perk, a "Watch" (movie) or "Play" (game) button appears, but it has no `onClick`. There is no content delivery mechanism — no streaming URL, no redirect, no modal. Purchased perks are fully inert after purchase.

**Resolution:**  
`Perk`/`internal_content` already has a `content_url` column. `OfficePerksWidget`'s Watch/Play button calls `window.open(perk.content_url, "_blank", "noopener,noreferrer")` when unlocked, and shows a disabled state with a "Content URL not set — contact admin" tooltip when it's empty. The admin "Add Perk" form has a **Content URL** field that sets it on creation. As of this refresh, an **Edit Perk** modal was also added (accessible via the pencil icon on each card in Admin → Perks → Current Perks Inventory) so `content_url`, `thumbnail_url`, `price`, and other fields can be updated on existing perks too — previously they could only be set at creation time. The two seeded demo perks were also updated with real, freely-licensed working links (Big Buck Bunny for the movie, 2048 for the game) in place of the placeholder `https://example.com/...` URLs.

---

#### Issue #10 — Notification Click-Through Is Non-Functional → ✅ **Resolved** (already wired and functional via `handleNotificationClick` in `page.tsx` and custom onClick in `page.tsx`'s JSX)

**File:** `src/app/page.tsx` (lines ~612–629)  
**Priority:** 🟡 High

**Problem:**  
The `Notification` type has a `link` field and the DB populates it, but the notification list renders each item as a non-interactive `<div>`. Clicking a notification does nothing.

**Expected behavior:**  
Clicking a notification should navigate to the relevant content (e.g., the post that was liked, the department that sent a request), mark that notification as read, and close the notification panel.

---

#### Issue #11 — No Profile Avatar / Photo Upload → ✅ **Resolved** (already wired and functional via `handleAvatarUpload` in `page.tsx` and custom upload UI overlay in `ProfileSection.tsx`)

**File:** `src/components/sections/ProfileSection.tsx`, `src/types/index.ts`  
**Priority:** 🟡 High

**Problem:**  
All avatars are rendered as initials in a colored circle. The `Profile` type has no `avatar_url` field. There is no image upload flow for profile pictures anywhere in the app.

**Expected behavior:**  
Users should be able to upload a profile photo (stored in Supabase Storage, URL saved to `profiles.avatar_url`). Avatars should render the photo when available and fall back to initials.

---

#### Issue #12 — Post Image Upload Uses `Math.random()` for Filename → ✅ **Resolved** (already uses `crypto.randomUUID()` in `handleCreatePost` inside `page.tsx`)

**File:** `src/app/page.tsx` (line ~295)  
**Priority:** 🟡 Medium

**Problem:**  
```ts
const fileName = `${Math.random()}.${fileExt}`;
```
`Math.random()` is not guaranteed to be unique and can collide, especially under concurrent uploads. It also produces unpredictable filenames.

**Expected behavior:**  
Use `crypto.randomUUID()` (available in modern browsers and Node.js 16+) for guaranteed uniqueness:
```ts
const fileName = `${crypto.randomUUID()}.${fileExt}`;
```

---

#### Issue #13 — Multiple Sidebar Nav Items Are Stub Placeholders → ✅ **Fixed** — Updated `NavItem.tsx` to automatically detect stubs (where `onClick` and `expandable` are absent), rendering them with a "Soon" badge, `opacity-40 cursor-not-allowed` styles, and a "Coming Soon" tooltip.

**File:** `src/app/page.tsx` (lines ~661–679)  
**Priority:** 🟡 Medium

**Problem:**  
The following nav items appear in the sidebar (when feature-flagged on) but clicking them does nothing — no `onClick`, no `setActiveTab`, no route:

- Memories
- Pages
- Events
- Watch
- Blogs
- Marketplace
- Funding
- Jobs
- Movies

They give the impression of features that exist but lead nowhere, reducing trust in the product.

**Expected behavior:**  
Either implement the destination for each item or disable their feature flags by default until implemented so they don't appear in the UI.

---

#### Issue #14 — Sidebar "Wallet" Nav Item Has No Destination → ✅ **Resolved** (nav item now calls `setActiveTab("wallet")`, rendering `WalletSection` in `<main>`)

**File:** `src/app/page.tsx` (line ~896)  
**Priority:** 🟡 Medium

**Problem:**  
The "Wallet" item in the sidebar nav renders with no `onClick`. The `WalletWidget` is always visible in the right sidebar, but the nav item is a dead click.

**Expected behavior:**  
The Wallet nav item should either scroll to the wallet widget, set an `activeTab` to a dedicated wallet view, or open a full-screen wallet modal.

---

#### Issue #15 — Left Sidebar "Total Savings" Shows `$` Instead of `¢` → ✅ **Resolved** (now shows `¢{balance}` with the label "Coin Balance")

**File:** `src/app/page.tsx` (line ~916)  
**Priority:** 🟡 Low

**Problem:**  
```tsx
<h3 className="text-3xl font-bold mb-4 font-mono">${balance.toLocaleString()}</h3>
```
The entire coin economy uses `¢` (HR Coins), but this sidebar card uses a `$` dollar sign prefix. The "Total Savings" label is also misleading — this is a coin balance, not a savings account.

**Expected behavior:**  
Replace `$` with `¢` and update the label to "Coin Balance" or "HR Coins" for consistency.

---

#### Issue #16 — `loadMorePosts` Ignores Active Tab Filter → ✅ **Fixed** — Refactored `loadMorePosts` in `page.tsx` to conditionally query and filter by `activeTab` server-side (using `.in` with `savedPostIds` for `saved_posts`, `.eq` for `my_articles`, and sorting by `likes_count` for `feed_popular`).

**File:** `src/app/page.tsx` (lines ~253–266), `src/components/sections/NewsFeed.tsx`  
**Priority:** 🟡 Medium

**Problem:**  
`loadMorePosts` always fetches the next page of all posts ordered by `created_at DESC`. Client-side filtering for tabs like `saved_posts`, `feed_popular`, or `my_articles` is applied after fetch. This means:
- Loading more on "Saved Posts" fetches unsaved posts and filters them out, wasting requests.
- "Popular Posts" sorts by likes only on the currently loaded set — new pages are appended unsorted, breaking the popular ordering.

**Expected behavior:**  
Either pass the active tab to `loadMorePosts` and apply appropriate server-side filters/ordering, or make tab-specific views fetch their data independently.

---

### 🟠 Priority 3 — Code Quality & Data Integrity

---

#### Issue #17 — `user` Typed as `any` Throughout → ✅ **Resolved**

**File:** `src/app/page.tsx` (line ~34, ~45), `src/context/DashboardContext.tsx` (line ~5, ~10)  
**Priority:** 🟠

**Problem:**  
`const [user, setUser] = useState<any>(null)` and `user: any` in the context interface removes all type safety on the Supabase auth user object. Any misuse of `user.id`, `user.email`, etc. will not be caught at compile time.

**Fix applied:**  
```ts
import type { User as SupabaseUser } from "@supabase/supabase-js"; // aliased in page.tsx — collides with the lucide-react `User` icon import
const [user, setUser] = useState<SupabaseUser | null>(null);
```
`DashboardContextValue.user` updated to `User | null` (no alias needed there — no icon import collision). With `strict`/`strictNullChecks` on, every `user.id` access inside handler functions (`page.tsx`, `ShareModal.tsx`) needed a non-null assertion (`user!.id`) since TypeScript can't statically know these handlers only run post-authentication; `session.user.id` call sites (already inside `if (session)` guards) were left as plain `session.user.id`, no assertion needed.

---

#### Issue #18 — ShareModal Reads Textarea Value via DOM Instead of React State → ✅ **Resolved** (replaced with `useState<string>` and a controlled `<textarea>`)

**File:** `src/components/modals/ShareModal.tsx` (line ~28)  
**Priority:** 🟠

**Problem:**  
```ts
const comment = (document.getElementById(`share-comment-${shareModalPost.id}`) as HTMLTextAreaElement)?.value;
```
This is an anti-pattern in React. DOM queries can return `null` and break silently. The value is lost on re-renders. If the element ID ever changes, the share comment silently becomes empty.

**Fix:**  
Replace with a `useState<string>("")` and a controlled `<textarea value={comment} onChange={...} />`.

---

#### Issue #19 — ShareModal Re-fetches All Posts Without Pagination After Share → ✅ **Resolved** (the insert now returns the new row via `.select().single()` and prepends it to local state instead of re-fetching)

**File:** `src/components/modals/ShareModal.tsx` (lines ~39–43)  
**Priority:** 🟠

**Problem:**  
```ts
const { data: postsData } = await supabase.from("posts").select(`*, author:profiles(*), shared_post:...`).order("created_at", { ascending: false });
if (postsData) setPosts(postsData as any);
```
This fetches **all posts** with no `.range()` limit. On a large dataset, this will return thousands of rows and potentially exceed Supabase's default 1000-row limit, silently truncating the feed or timing out.

**Fix:**  
Prepend the new shared post to the existing `posts` state locally instead of re-fetching all posts.

---

#### Issue #20 — `DashboardContext.Provider` Uses `as any` Cast → ✅ **Resolved** (`contextValue` is now typed `DashboardContextValue` directly; no cast at the provider boundary)

**File:** `src/app/page.tsx` (line ~531)  
**Priority:** 🟠

**Problem:**  
```tsx
<DashboardContext.Provider value={contextValue as any}>
```
The `DashboardContextValue` interface was written precisely to type this object, but the cast defeats all TypeScript checking at the provider boundary. Any missing or mistyped property in `contextValue` will not be caught.

**Fix:**  
Type the `contextValue` object properly so the cast is unnecessary:
```ts
const contextValue: DashboardContextValue = { ... };
```
Fix any mismatches that the compiler surfaces.

---

#### Issue #21 — `Comment` Interface Mismatches Actual DB Query Shape → ✅ **Resolved** (interface now uses `user_id`/`user`/`replies`, and is wired through `DashboardContext`, `page.tsx`, `NewsFeed.tsx`, and `PostImageModal.tsx` in place of `any`)

**File:** `src/types/index.ts` (line ~32), `src/app/page.tsx` (line ~521)  
**Priority:** 🟠

**Problem:**  
The `Comment` interface defines `author_id: string` and `author?: Profile`, but the `post_comments` query selects `user:profiles(*)`, returning a `user` field — not `author`. Runtime code accesses `comment.user?.full_name` (correct for the DB shape) but this will fail TypeScript strict checks and mislead developers.

**Fix:**  
Update the `Comment` interface to match the actual join shape:
```ts
interface Comment {
  id: string;
  post_id: string;
  user_id: string;      // was: author_id
  content: string;
  created_at: string;
  parent_id?: string;
  likes_count: number;
  user?: Profile;       // was: author?: Profile
  replies?: Comment[];  // add for nested structure
}
```

---

#### Issue #22 — Double Mutation in Share Flow → ✅ **Resolved** (added an atomic `increment_shares_count(post_id)` Postgres RPC; `handleShare` is now the sole mutator of `shares_count`)

**File:** `src/components/modals/ShareModal.tsx` (line ~37), `src/app/page.tsx` (lines ~505–520)  
**Priority:** 🟠

**Problem:**  
`ShareModal.handleShareToFeed` calls `handleShare(shareModalPost.id)` from context after inserting the share post. `handleShare` in `page.tsx` used a non-atomic read-then-write (`SELECT shares_count` → `UPDATE shares_count = count+1`), which risked lost updates under concurrent shares on the same post.

**Fix applied:**  
Replaced the read-then-write with a single atomic SQL function:
```sql
create or replace function public.increment_shares_count(post_id uuid)
returns integer
language sql
security invoker
set search_path = public
as $$
  update public.posts
  set shares_count = coalesce(shares_count, 0) + 1
  where id = post_id
  returning shares_count;
$$;
```
`handleShare` now calls `supabase.rpc("increment_shares_count", { post_id: postId })` and uses the returned count directly.

---

## 8. Prioritized Work Roadmap

### ✅ Must Fix — Core Functionality Broken — **ALL COMPLETE**

All 8 Priority 1 items resolved and verified with `npm run build` on 2026-07-01.

| # | Item | File(s) | Effort | Status |
|---|---|---|---|---|
| 1 | Fix feature flag schema mismatch (`key` / `is_active` vs `feature_key` / `is_enabled`) | `src/types/index.ts` | XS | ✅ Done |
| 2 | Implement Wallet Send (coin transfer modal + ledger entry) | `src/components/widgets/WalletWidget.tsx`, `src/app/page.tsx` | L | ✅ Done |
| 3 | Implement Employee Exchange "List Item" form/modal | `src/app/page.tsx` | M | ✅ Done |
| 4 | Wire Connection Decline button with delete handler | `src/components/widgets/NetworkWidget.tsx`, `src/app/page.tsx` | S | ✅ Done |
| 5 | Fix Discover tab — stabilise shuffle with `useMemo` | `src/components/sections/NewsFeed.tsx` | S | ✅ Done |
| 6 | Implement Post edit/delete (MoreVertical dropdown) | `src/components/sections/NewsFeed.tsx`, `src/app/page.tsx` | M | ✅ Done |
| 7 | Hook up Admin user search filter | `src/app/admin/page.tsx` | S | ✅ Done |
| 8 | Move Admin Nav Features panel inside `<main>` grid | `src/app/admin/page.tsx` | XS | ✅ Done |

---

### 🟡 Should Do — Incomplete UX

These issues make features feel broken or unfinished even though the underlying data exists.

| # | Item | File(s) | Effort | Status |
|---|---|---|---|---|
| 9 | Wire Watch/Play buttons on purchased perks (add `content_url` field) | `src/components/widgets/OfficePerksWidget.tsx`, `src/types/index.ts` | M | ✅ Done |
| 10 | Make notification items clickable (use `notification.link`, navigate and close) | `src/app/page.tsx` | S | ✅ Done |
| 11 | Add profile avatar photo upload (Supabase Storage + `avatar_url` field) | `src/components/sections/ProfileSection.tsx`, `src/types/index.ts` | L | ✅ Done |
| 12 | Replace `Math.random()` filename with `crypto.randomUUID()` for post images | `src/app/page.tsx` | XS | ✅ Done |
| 13 | Disable or implement stub nav items (Memories, Pages, Events, Watch, Blogs, Marketplace, Funding, Jobs, Movies) | `src/app/page.tsx`, `src/components/NavItem.tsx` | S–XL | ✅ Fixed |
| 14 | Wire Wallet sidebar nav item to wallet view or scroll | `src/app/page.tsx` | S | ✅ Done |
| 15 | Fix `$` → `¢` in left sidebar savings card; update label | `src/app/page.tsx` | XS | ✅ Done |
| 16 | Fix `loadMorePosts` to respect active tab filter server-side | `src/app/page.tsx` | M | ✅ Fixed |

---

### 🟠 Clean Up — Code Quality

These do not affect end-user functionality today but introduce risk, reduce type safety, or violate React best practices.

| # | Item | File(s) | Effort | Status |
|---|---|---|---|---|
| 17 | Type `user` as `User` from `@supabase/supabase-js` instead of `any` | `src/app/page.tsx`, `src/context/DashboardContext.tsx` | S | ✅ Done |
| 18 | Refactor `ShareModal` textarea to controlled React state | `src/components/modals/ShareModal.tsx` | S | ✅ Done |
| 19 | Fix post-share full re-fetch → local state prepend | `src/components/modals/ShareModal.tsx` | S | ✅ Done |
| 20 | Remove `as any` cast on `DashboardContext.Provider` | `src/app/page.tsx` | S | ✅ Done |
| 21 | Fix `Comment` interface to match DB join shape (`user_id`, `user`, `replies`) | `src/types/index.ts` | S | ✅ Done |
| 22 | Eliminate double-mutation in share flow (share count race condition) | `src/app/page.tsx`, `src/components/modals/ShareModal.tsx` | S | ✅ Done |

---

### Effort Key

| Symbol | Meaning |
|---|---|
| XS | < 30 minutes, single-line or trivial |
| S | 30 min – 2 hours, small contained change |
| M | 2–6 hours, new handler + UI component |
| L | 6+ hours, new feature with DB changes |
| XL | Multi-session, requires design decisions |

---

*End of TOWNHALL-DOCS.md*
