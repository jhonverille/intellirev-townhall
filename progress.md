## Current Task
Phase 3 (recognition badges) — code complete. Employee side verified; admin UI NOT yet verified.

## Done
1. `badges` + `user_badges` tables, RLS, `active_user_badges` view — done
2. `grant_badge` / `revoke_badge` RPCs (admin-only, granted_by from auth.uid()) — done
3. `notify_on_badge_grant` trigger — done, verified firing
4. `profiles.featured_badge_id` + `set_featured_badge` RPC + BEFORE UPDATE integrity trigger — done
5. Admin: 5th "Recognition Badges" tab (catalog CRUD) + award/revoke modal on Users rows — built, UNVERIFIED
6. `UserName` / `BadgeChip` components; badge shelf on ProfileSection; badges in ProfileModal — done
7. Featured badge joined via PROFILE_FIELDS so it appears on every surface at once — done
8. Notification wiring (`badge_granted` -> profile tab, violet Trophy icon) — done

## Found & fixed along the way
- Adding `badges.created_by` created a SECOND FK between profiles and badges, making the bare
  `badges(*)` embed ambiguous (300/PGRST201). This silently blanked the entire profile header
  because fetchProfile swallowed the error. Fixed by naming the FK in PROFILE_FIELDS, and
  fetchProfile now logs query errors instead of rendering blank.
  Same trap as the marketplace buyer_id one — any 2nd FK between two tables breaks unqualified embeds.

## NOT VERIFIED — needs admin credentials
The admin badge UI (catalog tab + award/revoke modal) has never been exercised. Test User is an
employee and promoting them to admin was blocked by the permission classifier (correctly — it is a
privilege escalation). Test Employee is the admin but their password is unknown.
To verify: log in as an admin, then Admin -> Recognition Badges (create/edit a badge) and
Admin -> Employee Directory -> the award icon on a row (grant, then revoke).

## Last Verified State
`npm run build` clean. Browser-verified as Test User (employee):
- grant_badge correctly rejected for a non-admin
- direct PATCH of profiles.featured_badge_id to an unearned badge REJECTED by the trigger
- two seeded grants produced two `badge_granted` notifications naming the granter
- badge shelf renders both badges; featuring one persisted to the DB
- featured badge shows beside the name in the feed AND survives "Load More"
  (11 stars across 20 posts — the regression the select-constant hoist prevents)
- notification renders violet bubble + Trophy icon

## Next (Phase 4 — sticker reactions)
Enum migration A alone ('sticker'), then content_url DROP NOT NULL, then guard notify_on_new_perk.
Then post_reactions + react_to_post + get_post_reaction_summary, PostReactions.tsx, NewsFeed wiring,
PostImageModal (TWO layout branches), and the Buy tab inside the picker.
Full plan: ~/.claude/plans/the-next-thing-we-valiant-popcorn.md
