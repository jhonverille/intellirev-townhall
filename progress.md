## Current Task
Upgrade Next.js 14.2.35 -> 15.x (>= 15.5.24 to clear the remaining critical advisories) with React 19, on branch security-hardening.

## Plan
1. Check versions / peer deps — done (lucide-react 0.378 lacked React 19 peer; bumped to 1.52.0; Supabase packages left alone)
2. npm install next@15.5.27 react@19.3.0 react-dom@19.3.0 lucide-react@1.52.0 @types/react(-dom)@19.3.0 eslint-config-next@15.5.27, all exact — done (first attempt died on ECONNRESET; retry clean)
3. tsc + lint + next build — done, zero code changes needed. Added outputFileTracingRoot to next.config.mjs (stray C:\Users\jhonv\package-lock.json confused root detection)
4. npm test on the Next 15 build — done: lint clean, db 25/25, e2e 4/4
5. npm audit --omit=dev: all `next` advisories gone; only Next's bundled postcss (build-time) remains, fixed only by Next 16 — done
6. Commit — done (472fde5)
7. Merge: main fast-forwarded to 472fde5 and pushed to origin (2026-10-06); security-hardening pushed too.
8. Deploy investigation (2026-10-06): user says "firebase". Firebase CLI 15.6.0 logged in; account has 3 projects (antigravity-portfolio-999, jhonverille-portfolio-web, work-hub-53aa2). No App Hosting backends anywhere; work-hub is on Spark (free). work-hub-53aa2.web.app serves a DIFFERENT static Next.js app ("Work Hub", no Townhall markers). => Townhall has never been deployed. No firebase.json/.firebaserc in repo. Middleware needs a server: Firebase App Hosting or webframeworks SSR both need Blaze; static export (Spark) would need client-side auth guards instead of middleware. Asked user to choose.

## Last Verified State
`npm test` fully green on Next 15.5.27 / React 19.3.0 (2026-10-06). Logged-in UI NOT exercised (needs a real session) — user should click through after deploy.

## Notes
- `next lint` is deprecated in 15.5 (removed in 16); still works. Migration to ESLint CLI: `npx @next/codemod@canary next-lint-to-eslint-cli .`
- Next 16 renames middleware -> proxy; not attempted.

## Previously completed (this branch)
- 7df9b63 migrations + security hardening (applied to prod 2026-10-06)
- 9a5a83d Next 14.2.35, role picker removed, pagination/share fixes
- 9eac815 public test creds removed from login
- a57af6f ESLint config + fixes
- 6a0eeb5 test:db + test:e2e suites

## User to-do (unchanged)
Rotate test account password; merge + deploy; browser-check Load More tabs; revoke sbp_ token; confirm sb_secret_ key deleted; `docker rm -f townhall-test`.
