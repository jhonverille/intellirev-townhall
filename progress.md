## Current Task
"Do all three" from the 2026-12-23 evaluation: safety fixes, broken features, clutter. Branch safety-repairs-cleanup, on top of restrict-signup-hide-perk-links (PR 2, still open). The migration is on live since 2026-12-24; the app change is in its own pull request on top of PR 2.

## Plan
1. Migration 20261223180000_safety_and_repairs.sql + checks in supabase/tests/security.sql — done
2. App: page.tsx rewritten; feed split into components/posts, search, notifications and perk dialog; admin panel split into components/admin — done
3. Removed: Employee Exchange, sticker shop, .bak files, manifest.md, TOWNHALL-DOCS.md, unused direct dependency playwright; architecture.md and README.md refreshed — done
4. Tested on a throwaway local copy, reviewed by a second reader, findings fixed — done
5. Applied to live, refreshed schema.sql and SNAPSHOT_VERSION, committed, PR — done

The code on main no longer matches live: its admin panel cannot save user edits until PR 2 and this branch are merged. Run this branch until then.

On live the migration also cleared the text copied into 20 shares, removed one leftover connection notification and the exchange and sticker_shop flags, and took away access to marketplace_items but kept its rows. The affected tables were saved first, outside the repo, on the owner's computer.

## Last Verified State (2026-12-24)
- Live compared with the saved copy: only the intended rows changed, balances untouched, logged-out visitors get nothing. The app was not logged in to on live.
- npm run test:db 98/98. Without the migration the first new checks fail and the run stops at the missing admin_adjust_coins.
- Applying it twice gives the same schema. Read-only check on live: the existing data fits the new limits.
- tsc and lint clean, build ok, Playwright 5/5.
- Browser checks on the local copy (real login service and rules, made-up users): 73/73, with 6 simultaneous unlocks charging once.
- NOT covered: live delivery of notifications; real file storage (a stand-in was used; its rules are in the database suite).

## Open
- User: set new passwords for the two live accounts; merge PR 2; confirm the old sbp_ token is revoked and the sb_secret_ key deleted.
- Before staff use it: hosting, backups, a real email sender, Next.js 15.5.31, automatic tests on GitHub, a baseline migration, and moving the project out of OneDrive.

---

# Earlier

- 2026-12-23, PR 2: new accounts wait for approval; perk links only for owners. Migration 20261223150000 is on live.
- 2026-12-23, PR 1 (merged): closed the holes for logged-out and deactivated users. Migration 20261223120000 is on live. Live was cut to one employee and one admin account.
- 2026-10-06: redesign with dark mode, reactions made free, stub menu items removed. Migrations up to 20261006150000 are on live. Auth allows http://localhost:3000/reset-password as a reset address; add the real one when the app is hosted.
