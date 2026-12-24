## Current Task
"Fix all": every bug and missing feature from the 2026-12-24 feature test. Done on branch fix-feature-test-findings; the database update is on live since 2026-12-24.

## Plan
1. Migration 20261224120000_fixes_from_feature_test.sql and its checks — done
2. App fixes and the missing features — done
3. Second reader's review, 10 findings fixed — done
4. All checks on a throwaway local copy — done
5. With the owner's OK: affected live rows saved outside the repo, dry run, applied to live, schema.sql and SNAPSHOT_VERSION refreshed, commit, PR — done
6. Merge the pull request — waiting for the owner

On live the migration added one "Starting coins" row of 1,000 for each of the two accounts. Nothing else in the data changed: balances are the same, no perk was hidden, no profile text was cut.

## Last Verified State (2026-12-24)
- Live compared with the saved copy: only those two rows were added, and each wallet's history now adds up to its balance. Logged-out visitors are refused everywhere, including the new email list.
- npm run test:db 114/114, with 16 new checks. tsc and lint clean, build ok, Playwright 5/5.
- Browser checks on the local copy (real login service and rules, made-up users): the 73 earlier ones and 95 newer ones pass, including everything that failed in the feature test.
- NOT covered: signing in on live, live delivery of notifications, real file storage.

## Open
- User: set new passwords for the two live accounts; confirm the old sbp_ token is revoked and the sb_secret_ key deleted.
- Before staff use it: hosting, backups, a real email sender, Next.js 15.5.31, automatic tests on GitHub, a baseline migration, and moving the project out of OneDrive.

---

# Earlier

- 2026-12-24: PR 2 and PR 3 merged into main; main matched live. Then a full feature test on a local copy found 10 groups of bugs, all fixed in the task above.
- 2026-12-23, PR 3: coin and post loopholes closed, broken features repaired, Employee Exchange and sticker shop removed. Migration 20261223180000 is on live; the rows it changed were saved outside the repo, on the owner's computer.
- 2026-12-23, PR 2: new accounts wait for approval; perk links only for owners. Migration 20261223150000 is on live.
- 2026-12-23, PR 1 (merged): closed the holes for logged-out and deactivated users. Migration 20261223120000 is on live. Live was cut to one employee and one admin account.
- 2026-10-06: redesign with dark mode, reactions made free, stub menu items removed. Migrations up to 20261006150000 are on live. Auth allows http://localhost:3000/reset-password as a reset address; add the real one when the app is hosted.
