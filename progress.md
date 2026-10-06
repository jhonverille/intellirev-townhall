## Current Task
UI/design overhaul: "more modern, clean, professional, smooth" (requested 2026-10-06). Working on main (deploy on hold; app not deployed anywhere).

## Plan
1. Audit current design (sub-agent) + baseline screenshots of /login (scratchpad/shots/before-*.png) — done
2. User decisions (2026-10-06): light + DARK with toggle; keep blue but refine; 16px base; OK to log in with test account locally, VIEW ONLY — done
2b. Logged-in baseline screenshots via scratchpad/shoot-app.cjs — done (note: test account is an EMPLOYEE, /admin redirects; admin page not screenshot-able)
3. Tokens: tailwind.config.js (CSS-var colors, primary scale, 2xs size, soft shadows, tailwindcss-animate), globals.css (light/.dark vars, 16px base, focus-visible, reduced-motion, .overline, .skeleton, .bg-brand-gradient), layout.tsx (no-flash theme script, Toaster) — done
3b. Codemods (scratchpad/codemod-design.mjs, codemod-status.mjs + hover fixup): slate→tokens, weights, 11px floor, 3xl→2xl, indigo→primary, alert()→notify(), status tints get dark: variants — done (1458 + 84 + 9 replacements; 0 slate/gray/indigo left)
4. Components — done: NavItem (button, primary, focus), ThemeToggle, MobileTabBar (lg:hidden bottom bar), Toaster + lib/notify, ui/Modal (Escape, overlay, focus, scroll lock; onClose via ref) adopted by SendCoins/Share/ListExchangeItem/Profile modals, ui/Avatar, ui/Skeleton (+PostSkeleton/ListSkeleton), lib/cn. page.tsx: header (sticky blur, mobile search, aria-labels, Avatar), sidebar sections Feed/Workspace + collapsed "Coming soon", isDataLoading flag (try/finally in fetchData) → skeletons in NewsFeed/Wallet/Perks/Network widgets, PostImageModal Escape + aria-labels, admin Escape handler + dialog animations.
5. Verify — done: `npm test` green (lint, db 25/25, build, Playwright 4/4). Screenshots light+dark+phone reviewed. "Dimmed sub-items" was a fullPage-capture artifact (Chromium replays entrance animations) — see lessons-learned. Real bug found via element shot: `.overline` class collided with Tailwind's overline utility → renamed `.eyebrow`. ThemeToggle added to login page.
6. Commit — pending (single commit "Redesign UI: design tokens, dark mode, …")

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
