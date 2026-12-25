## Current Task
Automatic checks on GitHub, and the npm audit findings. Done on branch github-checks-and-audit-fixes. No app code, database or live change.

## Plan
1. .github/workflows/checks.yml: lint, types, build and smoke tests; database rules — done
2. Fix all 12 audit findings without a major upgrade — done
3. All checks on a separate copy with a local database — done
4. Pull request — done
5. Merge — waiting for the owner. Afterwards, in the project folder: stop the dev server, git pull, npm install, start it again

package.json has an override that makes Next.js use the project's own postcss, because Next.js 15 pins an old one. Remove it when moving to Next.js 16.

## Last Verified State (2026-12-25)
- npm audit: 0 findings (before: 1 critical, 2 high, 9 moderate). Only releases that were at least two weeks old were used.
- npm ci, lint, build with type check, Playwright 5/5, npm run test:db 114/114 and 168 browser checks pass on the local copy.
- NOT covered: signing in on live, live delivery of notifications, real file storage.

## Open
- User: set new passwords for the two live accounts; confirm the old sbp_ token is revoked and the sb_secret_ key deleted.
- Before staff use it: hosting, backups, a real email sender, a baseline migration, and moving the project out of OneDrive.

---

# Earlier

- 2026-12-25: PR 5 merged, Next.js 15.5.27 to 15.5.31, installed in the project folder.
- 2026-12-25: PR 4 merged. It fixed every bug from the 2026-12-24 feature test and added the missing features. Migration 20261224120000 is on live, main matches live, and the rows it touched were saved outside the repo, on the owner's computer.
- 2026-12-24: PR 2 and PR 3 merged into main; main matched live. Then a full feature test on a local copy found 10 groups of bugs, all fixed in the task above.
- 2026-12-23, PR 3: coin and post loopholes closed, broken features repaired, Employee Exchange and sticker shop removed. Migration 20261223180000 is on live; the rows it changed were saved outside the repo, on the owner's computer.
- 2026-12-23, PR 2: new accounts wait for approval; perk links only for owners. Migration 20261223150000 is on live.
- 2026-12-23, PR 1 (merged): closed the holes for logged-out and deactivated users. Migration 20261223120000 is on live. Live was cut to one employee and one admin account.
- 2026-10-06: redesign with dark mode, reactions made free, stub menu items removed. Migrations up to 20261006150000 are on live. Auth allows http://localhost:3000/reset-password as a reset address; add the real one when the app is hosted.
