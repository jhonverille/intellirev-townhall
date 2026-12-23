## Current Task
Restrict who can sign up and hide unbought perk links (user picked "Sign-up and perk links", 2026-12-23). Branch restrict-signup-hide-perk-links. Applied to live 2026-12-23 (user approved).

## Plan
1. Migration 20261223150000_signup_approval_and_perk_links.sql: new accounts start inactive until an admin activates them; perk links move to perk_links, readable by current owners and admins — APPLIED to live 2026-12-23 after a dry run
2. App: middleware and login use is_active_user() and explain an inactive account; admin panel saves links to perk_links; perks widget loads links for owned perks — done
3. Fixed on the way: invisible Watch/Play button and uncoloured wallet transaction badges (missing space in class names); inactive people hidden from search — done
4. schema.sql re-dumped from live, SNAPSHOT_VERSION set to 20261223150000 — done
5. Commit, push, PR — done; merging is up to the user

Why approval and not a company-email rule: live has sign-up on and email confirmation off (checked 2026-12-23), so an address can be faked.

## Last Verified State (2026-12-23)
test:db 62/62 with the migration (and again on the refreshed snapshot), 6 fail without it. On live: 2 perk links moved unchanged, content_url gone, both accounts still active, logged-out reads refused. Sign-up and perk screens not tried on live. On a throwaway local copy: 11 new browser checks, 13 employee, 14 admin, all pass.

---

# Earlier work (2026-12-23): access holes

## Task
Close the database access holes found in the 2026-12-23 review (user picked "Security fixes", then asked Claude to apply it to live).

## Plan
1. Migration 20261223120000_close_access_holes.sql — APPLIED to live 2026-12-23
2. Exploit replays added to supabase/tests/security.sql; test-db.mjs applies migrations newer than SNAPSHOT_VERSION — done
3. Pushed with `npx supabase db push --remote` after a dry run and a 54/54 test run on the live schema — done
4. schema.sql re-dumped, SNAPSHOT_VERSION set to 20261223120000, committed — done
5. Logged-in check as an employee and an admin — done 2026-12-23 on a throwaway local copy (27/27), not on live (passwords unknown)
6. Cut live accounts to one employee (test.townhall@gmail.com) and one admin (test.ehr.employee@gmail.com) — done 2026-12-23, user approved; the other two were permanently deleted. Setting the two passwords — pending (user, SQL Editor)
7. Merge PR 1 into main — done 2026-12-23 (user approved)

Not covered by the migration (from the same review): sign-up is open to any email domain; signed-in users can read perk links without buying; department transfer and head assignment fail; stale or empty balance on user edit; double charge on simultaneous purchases; migrations cannot rebuild an empty database; Next.js 15.5.27 should go to 15.5.31.

## Last Verified State (2026-12-23)
`npm run test:db` 54/54 with the migration, on a throwaway copy of the live schema, and again on the refreshed snapshot. Without it, 17 checks fail. Applying it twice is fine. Lint clean apart from one old warning, build ok, Playwright 5/5. On live: logged-out reads and badge writes are refused, all 20 tables and storage carry the deactivation rule. Logged-in screens checked on a local copy (real login service, same rules, made-up users): 13 employee and 14 admin checks pass, including lockout and reactivation. Image uploads and live notifications not covered.

---

# Earlier work (2026-10-06)

## Task
UI/design overhaul: "more modern, clean, professional, smooth" (requested 2026-10-06). Working on main (deploy on hold; app not deployed anywhere).

## Plan
1. Audit current design (sub-agent) + baseline screenshots of /login (scratchpad/shots/before-*.png) — done
2. User decisions (2026-10-06): light + DARK with toggle; keep blue but refine; 16px base; OK to log in with test account locally, VIEW ONLY — done
2b. Logged-in baseline screenshots via scratchpad/shoot-app.cjs — done (note: test account is an EMPLOYEE, /admin redirects; admin page not screenshot-able)
3. Tokens: tailwind.config.js (CSS-var colors, primary scale, 2xs size, soft shadows, tailwindcss-animate), globals.css (light/.dark vars, 16px base, focus-visible, reduced-motion, .overline, .skeleton, .bg-brand-gradient), layout.tsx (no-flash theme script, Toaster) — done
3b. Codemods (scratchpad/codemod-design.mjs, codemod-status.mjs + hover fixup): slate→tokens, weights, 11px floor, 3xl→2xl, indigo→primary, alert()→notify(), status tints get dark: variants — done (1458 + 84 + 9 replacements; 0 slate/gray/indigo left)
4. Components — done: NavItem (button, primary, focus), ThemeToggle, MobileTabBar (lg:hidden bottom bar), Toaster + lib/notify, ui/Modal (Escape, overlay, focus, scroll lock; onClose via ref) adopted by SendCoins/Share/ListExchangeItem/Profile modals, ui/Avatar, ui/Skeleton (+PostSkeleton/ListSkeleton), lib/cn. page.tsx: header (sticky blur, mobile search, aria-labels, Avatar), sidebar sections Feed/Workspace + collapsed "Coming soon", isDataLoading flag (try/finally in fetchData) → skeletons in NewsFeed/Wallet/Perks/Network widgets, PostImageModal Escape + aria-labels, admin Escape handler + dialog animations.
5. Verify — done: `npm test` green (lint, db 25/25, build, Playwright 4/4). Screenshots light+dark+phone reviewed. "Dimmed sub-items" was a fullPage-capture artifact (Chromium replays entrance animations) — see lessons-learned. Real bug found via element shot: `.overline` class collided with Tailwind's overline utility → renamed `.eyebrow`. ThemeToggle added to login page.
6. Commit — done 4d0e949 (pushed)

## Phase 1 of the economy pivot: free reactions (2026-10-06, user: "proceed")
Decision (user approved the proposal): stickers become free reactions for everyone, multiple per post, 👍 like merged into one reaction row; sticker shop + Employee Exchange hidden behind new flags `sticker_shop`/`exchange` (off). Later phases: Kudos (give-only monthly allowance), Rewards catalog + admin fulfilment queue.
- Migration 20261006150000_free_reactions.sql — APPLIED to prod 2026-10-06 (trialled locally first: 29/29). schema.sql re-dumped.
- Client — done: PostReactions.tsx rewritten (ReactionRow = 👍 chip + sticker chips + "+" picker; StickerPicker shows all stickers, Shop tab only if appFeatures.sticker_shop); myReactions → Record<string, string[]>; handleReact toggles (RPC add / RLS delete); handleRemoveReaction removed; NewsFeed + PostImageModal use ReactionRow; Exchange widget + ListExchangeItemModal gated on appFeatures.exchange; ReactionSummary has content_id.
- Tests — done: 4 new db checks (H13–H16); npm test green (db 29/29, e2e 5/5). test:e2e now clears .next before building (OneDrive EINVAL seen twice).
- Commit — pending.

## Pass 2 (2026-10-06, user: "still hard and clunky… especially My Profile; add relevant features; flag irrelevant ones")
- Accounts question answered: 4 real accounts (2 admin: test.ehr.employee@gmail.com, qa.admin.badges@townhall.test; 2 employee). Passwords unrecoverable (hashed); recovery via magic link / SQL crypt() / new signup + SQL promote.
- User approved removing: 9 Coming-soon stubs, Recent Updates, Discover Posts, My Articles, sidebar Coin Balance card (→ Leaderboard), Copy Link share, big Good Morning card (→ compact greeting), duplicate Explore All.
- Done: Geist font; svg.lucide stroke 1.75; codemod-type.mjs (text-2xs+uppercase → text-xs normal-case medium; font-mono → tabular-nums; 79 changes); LeaderboardWidget; ProfileSection rewrite (cover, stats, completeness meter, tabs About/Collection/Connections/Activity/Account with change-password + sign out); Forgot password on login → /reset-password page (public in middleware); ActiveTab narrowed; migration 20261006120000_remove_stub_feature_flags.sql (NOT yet pushed — user runs `npx supabase db push --linked --yes`); 2 new Playwright tests.
- Second de-shout pass (text-xs + uppercase, 57 labels) + literal uppercase strings (SEND/HISTORY/LIST ITEM/UNLOCKED) + "ONLINE: role" pill removed.
- Bug found & fixed: profiles list query selected non-existent `email` column → request failed silently → Send Coins recipient list and Leaderboard were empty. Query now selects id, full_name, job_title, role, avatar_url, balance, is_active.
- Verify — done: `npm test` green (lint, db 25/25, build, Playwright 5/5). v3 screenshots: leaderboard populated, labels normal-case, profile page verified light+dark.
- Commit — done 686bf9f (pushed).
- 2026-10-06: migration 20261006120000_remove_stub_feature_flags applied to prod (6 flags remain: Departments, News Feed, People, Popular Posts, Saved Posts, Wallet). Auth uri_allow_list set to http://localhost:3000/reset-password via management API (site_url http://localhost:3000). When deployed, add the production /reset-password URL and update site_url.
- User must add http://localhost:3000/reset-password (and the deployed URL later) to Supabase Auth → URL Configuration → Redirect URLs for the reset email to work.

## Audit findings driving the design (verified by sub-agent, file:line in its report)
- animate-in classes (17) are dead: tailwindcss-animate not installed → install it
- No nav below lg (aside hidden lg:block, search hidden md:block) → add mobile tab bar + mobile search
- 121 texts at 8–10px; text-slate-400 ×153; uppercase micro-labels ×55 → type floor 11px, muted = slate-500
- 49 alert() + 6 confirm(); no toast → notify() + <Toaster/>
- 14 overlay copies, 4 backdrop styles, no Escape/focus trap → shared Modal + unified backdrop token
- 0 focus-visible; NavItem is a div → global focus-visible ring, NavItem → button, aria-labels on icon buttons
- 837 slate classes hardcoded → semantic tokens via CSS vars (bg-canvas/surface, border-edge, text-fg/muted…) migrated by codemod = dark mode
- Loading: 4 spinner styles, no skeletons; OfficePerksWidget "Loading perks..." shows when list is empty (false empty state)
- NavItem uses indigo while rest uses primary; `primary` = Tailwind default blue
- Comment thread duplicated ×3 (PostImageModal ×2, NewsFeed) — refactor, out of scope this pass
3. Design tokens (CSS vars + Tailwind theme), type scale, radius/shadow/motion scales — pending
4. Restyle components: shell/nav, cards, buttons, inputs, modals, feed, widgets, admin tables; skeleton loaders; reduced-motion-aware transitions; focus-visible rings — pending
5. Verify: lint, build, npm test, before/after screenshots desktop + phone — pending
6. Commit — pending

## Last Verified State
Baseline: main at 482d6b5 (pushed), `npm test` green on Next 15.5.27 / React 19. Login page screenshots captured (desktop + phone, login + signup).

## Notes
- Current styling: Tailwind 3, Inter via next/font, `primary` = Tailwind default blue copied into config, `html { font-size: 18px }` scales whole UI, slate neutrals, font-black/bold heavy, rounded-2xl/3xl cards, window.alert() for errors.
- Screenshot helper: scratchpad/shoot.cjs (needs MSYS_NO_PATHCONV=1; kills server tree with taskkill /T).

## User to-do (unchanged)
Rotate test account password; revoke sbp_ token; confirm sb_secret_ key deleted; `docker rm -f townhall-test`; decide deploy target (Firebase App Hosting/Blaze vs static export vs Vercel).
