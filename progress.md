## Current Task
Update Next.js from 15.5.27 to 15.5.31 (security fixes only). Done on branch update-nextjs-15.5.31. No database or live change.

## Plan
1. Update next and eslint-config-next in a separate copy — done
2. All checks on that copy with a local database — done
3. Pull request — done
4. Merge — waiting for the owner. Afterwards, in the project folder: stop the dev server, git pull, npm install, start it again

## Last Verified State (2026-12-25)
- Only Next.js's own packages changed in package-lock.json.
- npm run test:db 114/114, tsc and lint clean, build ok, Playwright 5/5, 168 browser checks pass on the local copy. next dev starts and passes the 4 sign-in session checks.
- npm audit (production packages): the critical finding is gone; 2 high and 2 moderate remain, in postcss (bundled with Next.js), ws and semver.
- NOT covered: signing in on live, live delivery of notifications, real file storage.

## Open
- User: set new passwords for the two live accounts; confirm the old sbp_ token is revoked and the sb_secret_ key deleted.
- Before staff use it: hosting, backups, a real email sender, the remaining npm audit findings (postcss inside Next.js, ws, semver), automatic tests on GitHub, a baseline migration, and moving the project out of OneDrive.

---

# Earlier

- 2026-12-25: PR 4 merged. It fixed every bug from the 2026-12-24 feature test and added the missing features. Migration 20261224120000 is on live, main matches live, and the rows it touched were saved outside the repo, on the owner's computer.
- 2026-12-24: PR 2 and PR 3 merged into main; main matched live. Then a full feature test on a local copy found 10 groups of bugs, all fixed in the task above.
- 2026-12-23, PR 3: coin and post loopholes closed, broken features repaired, Employee Exchange and sticker shop removed. Migration 20261223180000 is on live; the rows it changed were saved outside the repo, on the owner's computer.
- 2026-12-23, PR 2: new accounts wait for approval; perk links only for owners. Migration 20261223150000 is on live.
- 2026-12-23, PR 1 (merged): closed the holes for logged-out and deactivated users. Migration 20261223120000 is on live. Live was cut to one employee and one admin account.
- 2026-10-06: redesign with dark mode, reactions made free, stub menu items removed. Migrations up to 20261006150000 are on live. Auth allows http://localhost:3000/reset-password as a reset address; add the real one when the app is hosted.
