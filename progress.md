## Current Task
Phase 4 (sticker reactions) — COMPLETE and verified end-to-end.

## Done
1. Migration A (alone): content_type enum + 'sticker' — done
2. internal_content.content_url DROP NOT NULL — done
3. notify_on_new_perk guarded against stickers (no company-wide spam on sticker creation) — done
4. post_reactions table (mirrors post_likes + sticker_title/url snapshot, UNIQUE(user_id,post_id)) — done
5. react_to_post RPC (auth.uid()-derived, ownership+type checks, ON CONFLICT DO UPDATE) — done
6. get_post_reaction_summary RPC (batched aggregation) — done
7. notify_on_reaction trigger (shaped like notify_on_like, self-skip) — done
8. Client state: myReactions + postReactions (MERGE via fetchReactionSummaries, not replace) — done
9. src/components/PostReactions.tsx: PostReactionBar + StickerPicker (mine/shop tabs, compact prop) — done
10. NewsFeed.tsx wiring (Stats Row + 4th Action Bar button) — done
11. PostImageModal.tsx wiring — BOTH layout branches — done
12. Stickers excluded from OfficePerksWidget's perks feed (page.tsx fetch + loadMorePerks) — done
13. Admin: "sticker" option added to both content_type selects, URL field hidden for stickers — done
14. TOWNHALL-DOCS.md updated (schema, RPCs, component docs, stale Issue #9 line fixed in passing)

## Verified end-to-end (dev Supabase + real browser session as Test User)
- Sticker creation with content_url=null succeeds; notify_on_new_perk correctly did NOT fire
- Picker defaults to Shop tab when owning zero stickers; buying keeps popover open and the sticker
  becomes usable immediately (moved out of Shop list into My Stickers without closing/reopening)
- React via real RPC call recorded correctly; reacting again to the same post (ON CONFLICT) confirmed
  exactly 1 row, no duplicate
- Self-reaction correctly produced NO notification; reacting to another user's post correctly did
  ("Test User reacted Fire to your post.")
- Removing a reaction via genuine UI click (RLS DELETE, no RPC) confirmed row removed
- SELL-PERSISTENCE (the core design guarantee): transferred the reacted sticker's ownership away from
  the reactor — the post_reactions row and get_post_reaction_summary output were UNCHANGED
  (sticker_title still "Fire" even though the reactor no longer owns it)
- LOAD MORE MERGE (the flagged highest-risk regression): reacted to a post on page 1, reloaded,
  confirmed 2 reaction chips visible, clicked Load More, confirmed STILL 2 chips — page 1's reactions
  were not wiped when page 2 loaded

## Test artifacts left in dev DB (harmless)
Two stickers ("Fire" ¢20, "Clap" ¢15, no thumbnail_url). Fire changed hands twice during testing
(Test User -> J. Alterado via direct inventory transfer, simulating a resale). One post_reactions row
persists pointing at a sticker Test User no longer owns — this is the intended, verified behavior,
not a bug to clean up.

## Last Verified State
npm run build clean. All 4 phases of the badges/collection/stickers plan now complete:
~/.claude/plans/the-next-thing-we-valiant-popcorn.md
Not yet committed or pushed.

## Deferred (from the original plan, not started)
- Feed author badges next to name in the post list beyond what UserName already does at Tier 1
  render sites — Tier 2 sites (NetworkWidget, search results, DepartmentsSection, ShareModal,
  exchange seller) not yet migrated to <UserName>
- Profile frames / themes — each needs its own refactor first (Avatar component; CSS-variable palette)
- Unifying PostImageModal's two layout branches (~180 duplicated lines)
- Realtime user_inventory subscription so a completed sale updates the seller's UI live
- Project-wide REVOKE EXECUTE ... FROM anon hardening pass on all SECURITY DEFINER functions
