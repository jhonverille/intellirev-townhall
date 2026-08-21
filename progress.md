## Current Task
Sticker shortcodes — type :name: in posts/comments, hover tooltips. COMPLETE and verified.

## Shortcodes
- `internal_content.shortcode` + `slugify_shortcode()` SQL fn + partial unique index on stickers.
  Backfilled existing stickers from title (Fire -> fire, Clap -> clap).
- Auto-derivation: uploading `party-parrot.gif` fills a blank Title with "Party Parrot" ->
  `:party_parrot:`. Title and shortcode both overridable. Client mirrors the SQL slugify.
- `StickerText` renders :shortcode: as art at ALL text sites (post content, share_comment,
  shared-post content, comments, replies, ShareModal preview) — including BOTH PostImageModal
  layout branches.
- Picker gained an `onInsert` mode: a smile button in the post composer and every comment box
  inserts `:code:` for stickers you own. `align` prop added so the popover doesn't clip.
- Hover tooltips now read ":clap:  —  Clap" in the picker, and the shop tab lists the shortcode
  under each name, so people learn they can type it.

Verified in browser: typed "nice work :clap: shipping this" -> rendered with the GIF inline,
img alt/title=":clap:". Edge cases hold — "standup at 10:30 re: the :notasticker: plan — but
:clap: works" kept 10:30, kept "re:", kept the unknown :notasticker: as literal text, and
replaced only the real :clap:. No text corruption.

## Ownership enforcement — RESOLVED, now enforced server-side
enforce_sticker_ownership() trigger on posts + post_comments (BEFORE INSERT/UPDATE). Typing
:fire: requires owning Fire. In the DB, not the client, because PostgREST makes a client check
bypassable — same class as the earlier RPC actor-spoofing hole.

Key subtlety: a share copies the ORIGINAL post's content verbatim, so validating `content` on a
share would block you from sharing a post whose author used a sticker you don't own. The trigger
validates share_comment only when shared_post_id is set, and content otherwise.

Verified all six cases at the DB level:
  1. non-owner INSERT with :fire:        -> rejected
  2. owner INSERT with :fire:            -> allowed
  3. "10:30", "re:", ":notasticker:"     -> allowed (plain colons/unknown codes untouched)
  4. non-owner SHARES a post containing :fire: -> allowed (didn't author it)
  5. non-owner puts :clap: in own share_comment -> rejected
  6. non-owner EDITS :fire: into an existing post -> rejected
Error text: "You do not own :clap:, :fire: — buy it from the sticker shop to use it."
Also verified in the real UI that an owner posting :fire: still works (no false positive).

Rendering stays NOT ownership-gated on purpose: legitimately-posted stickers keep rendering for
everyone even if the author later sells them, matching the reaction "historical event" principle.

Fixed in passing: handleCreatePost discarded its `error` entirely, so a rejected post silently
vanished with no feedback. It now surfaces the message.

## Previously: Sticker art upload (Slack-style animated custom emoji) — COMPLETE and verified.

## Sticker art upload
Before: admins had to host art elsewhere and paste a URL. There was no upload, even though the app
already uploaded avatars and post images to Supabase Storage. Animated emoji rules out the
Unicode/emoji route (Unicode can't animate), so this is real file upload.

- New `stickers` storage bucket: public read, ADMIN-ONLY write (via is_admin() on storage.objects),
  512KB cap, MIME allowlist gif/png/jpeg/webp/apng.
- Admin perk form: Type = Sticker swaps the URL field for a file uploader with live preview;
  Content URL is hidden for stickers. Same in the Edit Perk modal.
- Filenames use crypto.randomUUID() so replacing art isn't defeated by CDN caching of a reused path.
- Animated GIFs needed ZERO rendering work — they animate natively in the <img> tags the sticker
  components already use.

Verified against the live project: non-admin upload -> 403 RLS denied; admin upload -> 200;
public read unauthenticated -> 200 with content-type image/gif; text/plain upload -> 415
invalid_mime_type; uploaded GIF renders in the reaction picker (img loaded, naturalWidth > 0).

## Previously: Bug-fix pass — COMPLETE. Three fixes, all verified. See "Bug fixes" below.

## Bug fixes (this pass)
1. **department_members RLS infinite recursion (42P17)** — THE BIG ONE, pre-existing since before
   this rewrite. "Heads can manage members" was FOR ALL with a USING clause selecting from
   department_members, from inside a policy ON department_members → every read of the table
   returned 500. This silently broke myMembership / myPendingDeptRequest / fetchDeptMembers for the
   entire life of the app. Fixed with is_department_head() SECURITY DEFINER helper + scoping the
   policy to UPDATE/DELETE. Verified: queries went 500 -> 200, and a full join flow now works
   (department detail loads, "Request to Join" creates a pending row, UI shows "⏳ Pending approval").
   This was the source of the mystery 500s visible in console since the very first session.
2. **Sticker picker popover rendered off-screen in PostImageModal** — the `compact` variant opened
   downward (`top-8`) from a bottom action bar, so it ran past the viewport (bottom 756 vs 720) with
   no scrollable ancestor to recover it; with a full sticker grid the Shop tab and buy buttons would
   be unreachable. Now opens upward. Verified fully in-viewport on both tabs.
3. **handlePurchase stale-closure** — setBalance/setPurchases read closure values while
   setMyInventory (same function) used the functional form. The new Shop tab keeps the popover open
   across purchases, making rapid successive buys likely, where the second would overwrite the
   first's deduction. Now all three use functional updates. Verified UI ¢140 == DB ¢140 after a buy.

## Still unexplained
One lone 400 remains on initial load (down from ~6 errors). All 20 load-time queries replayed
return 200, so it is not a data-layer failure — likely Supabase auth-refresh or realtime
negotiation. Not identified; the browser network tool only captures same-origin requests.

## Previously: Phase 4 (sticker reactions) — COMPLETE and verified end-to-end.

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
