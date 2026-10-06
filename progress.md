## Current Task
Security hardening + follow-up fixes from the 2026-10-05 project evaluation (free-plan Supabase features only).

## Plan
1. Dump live schema to supabase/schema.sql (read-only) — done
2. Migration supabase/migrations/20261005120000_security_hardening.sql — done (idempotent)
   - profiles: trigger blocks non-admin changes to role/balance/is_active
   - handle_new_user: always 'employee'
   - marketplace_items: writes only via RPCs; seller+buyer SELECT own rows
   - notifications: client INSERT policy dropped
   - profiles SELECT: authenticated only
   - storage: avatar/post_images writes limited to own uid/ folder; bucket size + mime limits
   - is_active: trigger syncs profiles.is_active -> auth.users app_metadata (+ backfill)
3. Remove "Admin / HR" role picker from login — done
4. Local Docker DB tests (scratchpad run_tests.sql) — done: baseline exploits FAIL; after migration 24/24 PASS; migration re-run clean
5. Push migration to production — done 2026-10-06 (user ran db push). Verified via re-dump: both triggers, employee-only signup, old policies removed, new policies + bucket limits present; migration list shows remote 20261005120000.
6. Next.js 14.2.3 -> 14.2.35 (pinned), npm audit fix (ws, nanoid) — done; images.unoptimized (optimizer endpoint verified off)
7. Share double count removed (page.tsx handleShare) + ShareModal stale-state fix; setPosts context type widened — done
8. Feed pagination: one server query per tab (fetchPostsPage), reload on tab query change, stable ordering, dedupe — done (typecheck/build only; not exercised in a browser)
9. Cleanup — PENDING, USER: `! docker rm -f townhall-test`; add `supabase/.temp` to .gitignore; revoke sbp_ token; confirm sb_secret_ key deleted

## Last Verified State
tsc --noEmit exit 0; next build OK on 14.2.35; `next start` smoke test: /login 200, / and /admin 307 -> /login when logged out, x-middleware-subrequest bypass header no longer bypasses, /_next/image 404 (optimizer off), role picker absent from /login HTML. Local DB tests 24/24 PASS.

## Remaining known issues
- Next.js advisories that are only fixed in 15.5.24+ (major upgrade; most target features unused here: next/image, server actions, rewrites, i18n)
- God-context / 1150-line page.tsx, accessibility, no ESLint config, no automated tests in repo
