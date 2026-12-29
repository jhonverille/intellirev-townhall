# architecture.md

Codebase facts for Townhall. How to install and run it is in README.md; do not repeat that here.

## Overview

Townhall is an internal employee network: Next.js 15 (App Router), React 19, Tailwind 3 and Supabase (Postgres, Auth, Storage, Realtime). The browser talks to Supabase directly with the public key. There are no API routes or server actions, so **the database rules are the security boundary**. A check in the app is only a convenience.

## Pages

| Path | File | Purpose |
|---|---|---|
| `/` | `src/app/page.tsx` | The dashboard. Owns all state and data loading and passes it down through `DashboardContext`. |
| `/admin` | `src/app/admin/page.tsx` | Admin panel. Loads its own data; one file per tab in `src/components/admin/`. |
| `/login` | `src/app/login/page.tsx` | Sign in, sign up, request a reset link. |
| `/reset-password` | `src/app/reset-password/page.tsx` | Where the reset link lands. Public. |

`useSession()` in `src/lib/useSession.ts` sends signed-out and inactive people to `/login`; the sign-in page sends signed-in people to `/`. Both run in the browser and only decide which page to show.

`npm run build` writes plain files to `out/` (`output: "export"`). There is no server, so nothing may use middleware, API routes, server actions or `next/headers`. `firebase.json` holds the Firebase Hosting settings: addresses without `.html`, security headers, and pages that are never cached so an update shows at once.

## Where things are

- `src/context/DashboardContext.tsx`: the shape of the dashboard state and the `useDashboard()` hook. No logic.
- `src/components/sections/`: one panel per tab. `widgets/`: the sidebars. `modals/`: dialogs. `posts/`: a post, its text and its comments, shared by the feed and the post dialog.
- `src/components/ui/`: `Modal`, `Avatar`, `Picture`, `Skeleton`. Use `Modal` for every dialog, and `Picture` for a picture from an address someone typed.
- `src/lib/supabase.ts`: the shared client, and a separate one for password resets whose links open on any device.
- `src/lib/queries.ts`: the select strings. Use these instead of writing a new one with an embedded profile.
- `src/lib/notify.ts`: `notify()` shows a toast; `failed(action, error)` shows an error in plain words and tells the caller to stop. A new unique or length rule needs its own wording there. Every request must handle its error.
- `src/lib/contentType.tsx`: icon, label and verb for movie, game and sticker.
- `src/types/index.ts`: types for the database rows.

## Database

Migrations are in `supabase/migrations/`, and `supabase/schema.sql` is a dump of the live result. The migrations alone cannot rebuild an empty database, because the oldest tables were made by hand.

| Table | Notes |
|---|---|
| `profiles` | One per account. New ones start inactive; `approved_at` is set the first time an admin switches one on. |
| `posts`, `post_comments`, `post_likes`, `comment_likes`, `post_reactions`, `post_saves`, `post_shares` | A share has `is_share`, `shared_post_id` and `share_comment`, never a copy of the original's text. |
| `internal_content`, `perk_links` | Perks and stickers. Links are apart so only owners and admins can read them. `is_active = false` hides an item; a perk without a link cannot be bought. |
| `user_inventory`, `purchases` | What someone owns is in `user_inventory`. `purchases` is only a log of receipts. |
| `ledger` | Every coin movement, from the 1,000 starting coins on. It adds up to the balance. |
| `departments`, `department_members` | `profiles.department` is kept in step by triggers; do not write it from the app. |
| `badges`, `user_badges` | Taking a badge back sets `revoked_at`, so filter on `revoked_at is null`. |
| `connections`, `notifications` | A notification has `type`, `message`, `source_id` and `is_read`. |
| `platform_features` | Parts of the app an admin can hide (`isOn()` in the dashboard): `key`, `label`, `category`, `is_active`. |
| `marketplace_items` | History of the removed Employee Exchange. The app has no access. |

### Changes that go through a function

| Function | Does |
|---|---|
| `purchase_perk` | Charges the catalog price and adds the perk. |
| `transfer_coins` | Sends coins to a colleague. |
| `admin_adjust_coins` | Adds or removes coins with a reason. The only way to change a balance by hand. |
| `admin_transfer_member`, `admin_set_department_head` | Move someone; choose a head. |
| `react_to_post`, `get_post_reaction_summary` | Sticker reactions. |
| `admin_list_emails` | The sign-in emails, for admins only. |
| `grant_badge`, `revoke_badge`, `set_featured_badge` | Badges. |
| `is_admin`, `is_active_user`, `is_department_head` | Checks for use in policies. |

### Rules for new database code

- A new table in `public` gets row level security by itself (event trigger `ensure_rls`), so the app sees nothing in it until you add policies. It also needs the "Deactivated users have no access" policy; the suite checks.
- Take the acting person from `auth.uid()`. Never accept them as a parameter: that once let anyone spend someone else's coins.
- Never write a policy that queries its own table. It recurses; use one of the check functions.
- Name the foreign key when embedding `badges` from `profiles`. There are two, and PostgREST refuses to guess.
- Posts, comments and notifications grant access per column. A new column needs its own grant.
- Add a check to `supabase/tests/security.sql` for every new rule.

## Styling

Use the color names from `tailwind.config.js` (`bg-surface`, `text-fg`, `border-edge`, `primary-*`). They switch with dark mode; raw `slate-*` or `gray-*` do not. Colors live in `src/app/globals.css`, fonts and corners in `tailwind.config.js`.

The look is a printed page: warm paper, hairline borders, square corners, terracotta accent. `h1` to `h3` are condensed capitals by themselves; use `.display` for the same face elsewhere (big numbers) and `.eyebrow` for small typewriter labels. Main buttons are `bg-ink text-ink-fg hover:bg-primary-600`; set button text in `uppercase tracking-wider`. Write texts in normal case and let the CSS capitalize them. Combine classes with `cn()` from `src/lib/cn.ts`.
