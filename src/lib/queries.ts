/**
 * Shared Supabase select strings.
 *
 * These were previously copy-pasted across ~16 call sites — the post select alone appeared in 9
 * places, including all four `loadMorePosts` branches. That made any change to the embedded profile
 * shape a 9-file edit where missing one produced a nasty intermittent bug: the new field would be
 * present on initial load and silently vanish after "Load More".
 *
 * Everything that embeds a profile composes PROFILE_FIELDS, so adding a joined field (e.g. the
 * featured badge) is a one-line change here rather than a hunt through page.tsx.
 */

/** Fields selected for any embedded profile (post author, commenter, connection peer, seller). */
export const PROFILE_FIELDS = "*";

/** Posts, including the embedded original when the post is a share. */
export const POST_SELECT =
  `*, author:profiles(${PROFILE_FIELDS}), shared_post:shared_post_id(*, author:profiles(${PROFILE_FIELDS}))`;

/** Posts without the shared-post embed — for creates and lookups where the share chain isn't needed. */
export const POST_SELECT_BASIC = `*, author:profiles(${PROFILE_FIELDS})`;

/** Comments and replies from post_comments. */
export const COMMENT_SELECT = `*, user:profiles(${PROFILE_FIELDS})`;

/** Connections, with both sides resolved (the FK hints are required — two FKs to profiles). */
export const CONNECTION_SELECT =
  `*, requester:profiles!connections_requester_id_fkey(${PROFILE_FIELDS}), recipient:profiles!connections_recipient_id_fkey(${PROFILE_FIELDS})`;

/** Exchange listings with seller and the catalog item behind the listing. */
export const MARKETPLACE_SELECT =
  `*, seller:profiles!marketplace_items_seller_id_fkey(${PROFILE_FIELDS}), content:internal_content(*)`;

/** Exchange listings with seller only — used by global search. */
export const MARKETPLACE_SELECT_BASIC =
  `*, seller:profiles!marketplace_items_seller_id_fkey(${PROFILE_FIELDS})`;

/** Inventory rows joined with the catalog item they refer to. */
export const INVENTORY_SELECT = `*, content:internal_content(*)`;
