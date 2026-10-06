## 2026-10-06 — Playwright tested a stale server
**Mistake:** A `next start` smoke-test server started in the background and later "stopped" with TaskStop left its `node.exe` child alive on Windows, still serving an old build on port 3123. `reuseExistingServer: !process.env.CI` then made Playwright silently test that old build, so a passing/failing result said nothing about the current code.
**Correction:** Kill the actual listener (`netstat -ano | grep :PORT` → `taskkill //PID … //F`) and set `reuseExistingServer: false` so Playwright fails loudly if the port is busy. Clicks on statically prerendered pages must retry until the UI reacts (`expect(async…).toPass()`), because a click before hydration is lost.
**Rule:** Before trusting a browser test result, confirm the server under test was started by the test run. Never configure Playwright to reuse an existing server for build-verification tests.

## 2026-10-06 — Class-name codemod matched inside variant prefixes
**Mistake:** A regex like `\b(bg-red-50)\b` also matched the tail of `hover:bg-red-50`, so a "add dark: variant" pass turned a hover tint into an always-on dark background (visible on the logout button). The same pass also ran over the brand-new `lib/notify.ts` and rewrote `alert(` inside its own doc comment, inserting a self-import.
**Correction:** Scope class regexes with a lookbehind that excludes `:` (and `/`, `-`, `.`), handle `hover:`/`focus:`/`group-hover:` forms explicitly, exclude files the migration itself created, and grep for the mis-scoped pattern afterwards.
**Rule:** Treat every bulk class rewrite as untrusted until a follow-up grep proves no variant-prefixed or self-authored file was touched.

## 2026-10-06 — Full-page screenshots replay entrance animations
**Mistake:** Diagnosed "dimmed sidebar sub-items" from Playwright `fullPage` captures. Computed styles were correct at every sampled time; Chromium's full-page capture re-runs CSS `animate-in` entrance animations, so the capture showed the sub-menu mid-fade.
**Correction:** Judge rendering from element or viewport screenshots (or `animations: "disabled"`), and confirm with computed styles before changing code.
**Rule:** A full-page screenshot is layout evidence, not animation/opacity evidence.

## 2026-10-06 — Component class names must not shadow Tailwind utilities
**Mistake:** Named a section-label component class `.overline`; Tailwind's built-in `overline` utility (`text-decoration: overline`) drew a line above every section heading.
**Correction:** Renamed to `.eyebrow`. Before adding an `@layer components` class, check `npx tailwindcss` docs or grep the built CSS for an existing utility of that name.
**Rule:** Prefix or pick non-utility names for custom component classes (`eyebrow`, `skeleton`, `bg-brand-gradient`), never a CSS property value.

## 2026-10-06 — Build output inside a OneDrive folder is unreliable
**Mistake:** `next build` failed twice with `EINVAL: invalid argument, readlink '.next/...'`, and `rm -rf .next` reported "Directory not empty", because the OneDrive sync client held handles on files under `.next/`.
**Correction:** `cmd /c rmdir /s /q .next` cleared it; `test:e2e` now deletes `.next` before every build. The durable fix is to keep the repo (or at least `.next`/`node_modules`) out of OneDrive-synced paths, or exclude those folders from sync.
**Rule:** When a build fails on a filesystem error under `.next`, clear the directory and rebuild before suspecting the code; and flag OneDrive-hosted repos to the user as a recurring hazard.
