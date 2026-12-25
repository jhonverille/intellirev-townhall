## Current Task
New look, after a picture the user gave (editorial portfolio page). On branch editorial-theme, pull request open, not merged. Looks only: no behavior, database or live change.

## Plan
1. Colors, fonts, corners and shadows in globals.css, layout.tsx and tailwind.config.js — done
2. Header, page frame, cards, buttons, sign-in, profile, wallet, departments, admin, pop-ups — done
3. Checked in light, dark, phone (390), small laptop (1024) and desktop (1440) size — done
4. Commit and pull request — done
5. User merges it — pending

## Last Verified State (2026-12-25)
- Local copy with made-up users: types, lint and build clean, Playwright 5/5, 168/168 browser checks. No screen is wider than the window, long names included.
- After those checks only pale grey texts were darkened (types, lint and the sign-in page rechecked).
- Text contrast is 4.5 or higher in both modes; the paler `text-faint` is only for icons.
- NOT covered: signing in on live, live delivery of notifications, real file storage.

## Open
- Departments made with the old default color stay blue (#3b82f6 is stored with them, and is still the database default). An admin can change each one in the Admin Panel; new ones start terracotta.
- User: set new passwords for the two live accounts; confirm the old sbp_ token is revoked and the sb_secret_ key deleted.
- Full backup of live (database and pictures) made and restore-tested on 2026-12-25; kept outside the repo on the owner's computer, with a README. Automatic backups need Supabase Pro.
- Before staff use it: hosting, automatic backups, a real email sender, a baseline migration, and moving the project out of OneDrive.

---

# Earlier

- 2026-12-25: PR 6 merged. Checks run on GitHub for every pull request, npm audit is at 0 findings. package.json has an override that makes Next.js use the project's own postcss; remove it when moving to Next.js 16.
- 2026-12-25: PR 5 merged, Next.js 15.5.27 to 15.5.31, installed in the project folder.
- 2026-12-25: PR 4 merged. It fixed every bug from the 2026-12-24 feature test and added the missing features. Migration 20261224120000 is on live, main matches live, and the rows it touched were saved outside the repo, on the owner's computer.
- 2026-12-24: PR 2 and PR 3 merged into main; main matched live. Then a full feature test on a local copy found 10 groups of bugs, all fixed in the task above.
- 2026-12-23, PR 3: coin and post loopholes closed, broken features repaired, Employee Exchange and sticker shop removed. Migration 20261223180000 is on live; the rows it changed were saved outside the repo, on the owner's computer.
- 2026-12-23, PR 2: new accounts wait for approval; perk links only for owners. Migration 20261223150000 is on live.
- 2026-12-23, PR 1 (merged): closed the holes for logged-out and deactivated users. Migration 20261223120000 is on live. Live was cut to one employee and one admin account.
- 2026-10-06: redesign with dark mode, reactions made free, stub menu items removed. Migrations up to 20261006150000 are on live. Auth allows http://localhost:3000/reset-password as a reset address; add the real one when the app is hosted.
