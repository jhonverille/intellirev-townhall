## Current Task
A free demo: Townhall as plain files on Firebase Hosting's free Spark plan, Supabase stays on Free (user decision, 2026-12-28). Online since 2026-12-28: https://intellirev-townhall.web.app

## Plan
1. Sign-in check moved from src/middleware.ts into the browser (src/lib/useSession.ts) — done
2. Build as plain files (output: "export"), firebase.json, scripts/serve-out.mjs for checking a build here — done
3. Smoke tests and docs — done
4. Test in a separate copy — done
5. Pull request 8, merged — done
6. Free Firebase project intellirev-townhall created, main (2ee8c08) published — done
7. Supabase Auth: site URL is the new address, its /reset-password is allowed next to the localhost one; nothing else changed — done
8. Test signed in on the published site — done as admin (2026-12-28): feed, pictures, Admin Panel; the employee account not tried there yet

## Last Verified State (2026-12-28)
- Free version: types, lint and build clean, 1.6 MB of files, no secret keys in them, Playwright 7/7 (three new ones cover switched-off accounts, ended sessions and skipping the sign-in page).
- Published site: every address works, the security and caching headers arrive, signed-out visitors land on /login, an unknown address gives 404, and a made-up reset link returns to the published reset page. A signed-out visitor is refused by the database for profiles, posts, notifications, ledger and perk links.
- Publishing again: README, under Publishing. Build outside the project folder while the dev server runs, because both use .next.
- The built files with the real settings: the admin reached the dashboard and Admin Panel, the employee was sent away from /admin.
- Loading: about 1 s when the live database is awake, 6 to 8 s on the first visit after a quiet time. The sign-in check is 0.5 to 0.7 s of that.
- Not rerun on this branch: the database suite (no database change) and the 168 browser checks of the new look.
- Signing in on live works for both accounts (admin 2026-12-26, employee 2026-12-28, both seen on live).
- Instant notifications work on live (2026-12-28): the employee liked an admin post, and the admin bell went from 2 to 3 unread about 0.6 s after live saved it, with no reload or data request in between. Only a like was tried.
- Two logins side by side on this computer: use http://localhost:3000 for one account and http://127.0.0.1:3000 for the other.
- Pictures work on live (2026-12-28): the employee posted a small test image, the admin saw it, and after the user deleted the post in Chrome both the post and its file were gone (28 posts, 3 post pictures, as before).
- The Browser pane in the Claude app cannot answer "are you sure?" questions; use Chrome to delete things.
- NOT covered: uploading profile pictures and stickers on live.

## Open
- Departments made with the old default color stay blue (#3b82f6 is stored with them, and is still the database default). An admin can change each one in the Admin Panel; new ones start terracotta.
- Key cleanup finished on 2026-12-28: the user deleted the old "Intellirev" and "Claude" access tokens. The cli_ token stays, the Supabase CLI here uses it.
- Townhall uses the new publishable key since 2026-12-28, here (.env.local) and on the published site, where the admin was checked signed in. The legacy keys (anon, service_role) were switched off and the default secret key deleted on 2026-12-28; the site was checked afterwards and works.
- Full backup of live (database and pictures) made and restore-tested on 2026-12-25; kept outside the repo on the owner's computer, with a README. Automatic backups need Supabase Pro.
- Before staff use it: automatic backups, a real email sender, a baseline migration, and moving the project out of OneDrive.
- "Live" in these notes means the Supabase database. The demo site uses that same database.

## Free plan limits
- Firebase Spark: 10 GB storage, 10 GB transfer a month; the site is switched off until next month if the transfer runs out.
- Supabase Free: pauses after a week without use, no automatic backups, reset emails only reach members of the Supabase team. Sign-up needs no email (auto-confirm is on).
- Later, for real use: the same Firebase Hosting can stay; Supabase Pro ($25 a month) for backups and no pausing, a real email sender (Resend is free up to 100 a day) and a domain.

---

# Earlier

- 2026-12-29, branch guard-new-tables: new tables get row level security by themselves. Migration 20261229120000 is on live; database suite 116/116. Making a table on live was not tried.
- 2026-12-26: PR 7 merged, the editorial look (looks only). On 2026-12-28 sign-in, instant notifications and pictures were tested on live and work.
- 2026-12-25: PR 6 merged. Checks run on GitHub for every pull request, npm audit is at 0 findings. package.json has an override that makes Next.js use the project's own postcss; remove it when moving to Next.js 16.
- 2026-12-25: PR 5 merged, Next.js 15.5.27 to 15.5.31, installed in the project folder.
- 2026-12-25: PR 4 merged. It fixed every bug from the 2026-12-24 feature test and added the missing features. Migration 20261224120000 is on live, main matches live, and the rows it touched were saved outside the repo, on the owner's computer.
- 2026-12-24: PR 2 and PR 3 merged into main; main matched live. Then a full feature test on a local copy found 10 groups of bugs, all fixed in the task above.
- 2026-12-23, PR 3: coin and post loopholes closed, broken features repaired, Employee Exchange and sticker shop removed. Migration 20261223180000 is on live; the rows it changed were saved outside the repo, on the owner's computer.
- 2026-12-23, PR 2: new accounts wait for approval; perk links only for owners. Migration 20261223150000 is on live.
- 2026-12-23, PR 1 (merged): closed the holes for logged-out and deactivated users. Migration 20261223120000 is on live. Live was cut to one employee and one admin account.
- 2026-10-06: redesign with dark mode, reactions made free, stub menu items removed. Migrations up to 20261006150000 are on live. Auth allows http://localhost:3000/reset-password as a reset address; add the real one when the app is hosted.
