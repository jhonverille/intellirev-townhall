## Current Task
Phase 1 (foundations) + Phase 2 (My Collection) — COMPLETE, uncommitted.

## Plan
1. Fix `Notification` interface + dead `n.link` branch — done
2. Fix RPC actor-spoofing hole — done (old signatures DROPPED, not just replaced)
3. Extract `src/lib/contentType.tsx`, narrow `Perk.content_type` union — done
4. Hoist select strings to `src/lib/queries.ts` (16 call sites) — done
5. My Collection card on ProfileSection — done
6. Correct TOWNHALL-DOCS.md — done
7. Verify — done

## Found & fixed along the way (not in the original plan)
- `purchase_perk` also trusted a **caller-supplied price** — any perk could be bought for 0¢.
  Price now read from the catalog.
- `purchases` had `UNIQUE(user_id, content_id)` left over from when it was the ownership table.
  That made re-buying an item you had sold impossible (23505). Constraint dropped; it is now a
  true append-only receipt log.

## Last Verified State
`npm run build` clean. Browser-verified against dev Supabase as Test User:
- My Collection renders empty state, then grouped ("MOVIES (1)") after a purchase, with the
  "LISTED" chip appearing once the item was listed at 400¢.
- Re-buy after resale now succeeds (was 23505): balance 695 → 195, 2 receipt rows recorded.
- Price is taken from the catalog, not the client.
- Spoofing attempts against the OLD signatures (`p_user_id`, `sender_id`) both return
  PGRST202 404 — the vulnerable overloads no longer exist.

## Next (Phase 3 — badges)
Separate `badges` + `user_badges` tables, `grant_badge`/`revoke_badge` RPCs, `notify_on_badge_grant`
trigger, admin 5th tab + grant/revoke modal, badge shelf on profile, then `profiles.featured_badge_id`
with a BEFORE UPDATE trigger (profiles has a permissive self-update policy, so the RPC alone cannot
prevent featuring a badge you were never granted). Full plan:
~/.claude/plans/the-next-thing-we-valiant-popcorn.md
