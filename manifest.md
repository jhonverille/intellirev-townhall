# Townhall Manifest

## Project Goal
Priority 2 batch 2 complete: stub nav items now visually disabled with "Coming Soon" badges, and `loadMorePosts` now applies correct server-side filters per active tab (saved_posts, my_articles, feed_popular).

## Approach
- **Posts feed**: Server-side cursor pagination using Supabase `.range()`. Initial load fetches `PAGE_SIZE = 10` posts. A "Load More" button at the bottom of `NewsFeed` fetches the next batch and appends to state. When there are no more posts, the button is hidden.
- **Office Perks**: Server-side pagination using `.range()`. Initial load fetches `PERKS_PAGE_SIZE = 4` perks. An "Explore All" / "Load More" button fetches additional perks and appends.

## Task List

- [x] T1 — Write manifest (this file)
- [x] T2 — Extend `DashboardContext` with pagination state and handlers for posts
- [x] T3 — Refactor posts fetch in `page.tsx` to use range(0, PAGE_SIZE-1)
- [x] T4 — Add `loadMorePosts` handler in `page.tsx`
- [x] T5 — Update `NewsFeed.tsx` to render "Load More" button
- [x] T6 — Extend `DashboardContext` with pagination state and handler for perks
- [x] T7 — Refactor perks fetch in `page.tsx` to use range(0, PERKS_PAGE_SIZE-1)
- [x] T8 — Add `loadMorePerks` handler in `page.tsx`
- [x] T9 — Update `OfficePerksWidget.tsx` to render "Load More" button
- [x] T10 — Run `npm run build` to validate TypeScript and compilation

## Dependencies
- T2 must complete before T3, T4, T5
- T6 must complete before T7, T8, T9
- T3+T4 can run in parallel with T7+T8 (different state slices)
- T5 depends on T3+T4; T9 depends on T7+T8
- T10 depends on all previous tasks

## Parallel Safety
- T3 and T7 touch the same file (`page.tsx`) — execute sequentially
- T2 and T6 touch the same file (`DashboardContext.tsx`) — execute together (one edit)
- T4 and T8 touch `page.tsx` — execute sequentially
- T5 touches `NewsFeed.tsx` only
- T9 touches `OfficePerksWidget.tsx` only

## Fallback Plan
- If Supabase `.range()` pagination encounters RLS issues: use `.limit()` + offset parameter instead
- If TypeScript errors from context type extension: cast via `as any` temporarily and note for cleanup
- If build fails: revert individual file changes and identify the error

## Error-Handling Rules
- **Environment blockers** (missing env vars, no DB): stop and report
- **Logic errors** (TypeScript type mismatch): fix inline before moving to next task
- **Scope blockers** (feature requires DB schema change): document in Error Log, skip task, ask for human input

## Validation Criteria
- T2/T6: `DashboardContext.tsx` exports new fields `postsPage`, `hasMorePosts`, `isLoadingMorePosts`, `loadMorePosts`, `perksPage`, `hasMorePerks`, `isLoadingMorePerks`, `loadMorePerks`
- T3: `page.tsx` posts fetch uses `.range(0, PAGE_SIZE - 1)` — verified by reading the file
- T4: `loadMorePosts` handler exists in `page.tsx` and appends posts using spread
- T5: "Load More" button visible in `NewsFeed.tsx`, gated on `hasMorePosts`
- T7: `page.tsx` perks fetch uses `.range(0, PERKS_PAGE_SIZE - 1)`
- T8: `loadMorePerks` handler exists in `page.tsx`
- T9: "Load More" link in `OfficePerksWidget.tsx` works
- T10: `npm run build` exits with code 0

## Error Log
(none)

## Execution Log
- T1 — manifest.md written. Goal and task plan established.
- T2+T6 — `DashboardContext.tsx` extended: added `postsPage`, `hasMorePosts`, `isLoadingMorePosts`, `loadMorePosts`, `perksPage`, `hasMorePerks`, `isLoadingMorePerks`, `loadMorePerks` to `DashboardContextValue` interface.
- T3 — Posts fetch in `fetchData` now uses `.range(0, PAGE_SIZE - 1)` (PAGE_SIZE = 10). Sets initial `postsPage = 0` and `hasMorePosts` based on result count.
- T4 — `loadMorePosts` handler added to `page.tsx`: fetches next range, appends to `posts` state, advances `postsPage`, updates `hasMorePosts`.
- T7 — Perks fetch now uses `.range(0, PERKS_PAGE_SIZE - 1)` (PERKS_PAGE_SIZE = 4). Sets `perksPage = 0` and `hasMorePerks`.
- T8 — `loadMorePerks` handler added to `page.tsx`: fetches next range, appends to `perks` state.
- T5 — `NewsFeed.tsx` updated: destructures `hasMorePosts`, `isLoadingMorePosts`, `loadMorePosts`; renders "Load More Posts" button below post list gated on `hasMorePosts`.
- T9 — `OfficePerksWidget.tsx` updated: destructures pagination fields; "Explore All" replaced with functional load-more button; "Load More Perks" button added at bottom of list.
- T10 — `npm run build` exited 0. All TypeScript valid. Bundle: `/` 170 kB, `/admin` 157 kB, `/login` 152 kB.
- T11 (NavItem stubs) — `NavItem.tsx` updated: stubs auto-detect as `isStub = !onClick && !expandable`. Render `opacity-40 cursor-not-allowed` with "Soon" badge and "Coming Soon" tooltip. Covers Memories, Pages, Events, Watch, Blogs, Marketplace, Funding, Jobs, Movies.
- T12 (loadMorePosts filter) — `loadMorePosts` in `page.tsx` now branches on `activeTab`: `saved_posts` uses `.in("id", savedArr)`, `my_articles` uses `.eq("author_id", user.id)`, `feed_popular` uses `.order("likes_count", desc)`, all others keep chronological order.
- T13 — `npm run build` exited 0. Bundle: `/` 175 kB, `/admin` 157 kB, `/login` 152 kB.
