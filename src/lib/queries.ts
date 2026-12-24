/**
 * Shared Supabase select strings, so a joined field is added in one place and shows up on every
 * surface at once.
 */

/**
 * Fields for any embedded profile (post author, commenter, connection peer), with the featured badge.
 *
 * The FK must be named: `profiles` has two relationships to `badges` (featured_badge_id, and
 * badges.created_by pointing back), so a bare `badges(*)` is ambiguous and PostgREST refuses it.
 */
export const PROFILE_FIELDS = "*, featured_badge:badges!profiles_featured_badge_id_fkey(*)";

/** Posts, with the original embedded when the post is a share. */
export const POST_SELECT =
  `*, author:profiles(${PROFILE_FIELDS}), shared_post:shared_post_id(*, author:profiles(${PROFILE_FIELDS}))`;

/** Comments and replies from post_comments. */
export const COMMENT_SELECT = `*, user:profiles(${PROFILE_FIELDS})`;

/** Connections, with both sides resolved (two FKs to profiles, so both must be named). */
export const CONNECTION_SELECT =
  `*, requester:profiles!connections_requester_id_fkey(${PROFILE_FIELDS}), recipient:profiles!connections_recipient_id_fkey(${PROFILE_FIELDS})`;

/** Departments with their head. */
export const DEPARTMENT_SELECT = "*, head:profiles!departments_head_id_fkey(id, full_name, job_title)";

/** Escapes what LIKE treats as wildcards, so searching "50%" looks for that text. */
export function likePattern(text: string) {
  return `%${text.replace(/[\\%_]/g, "\\$&")}%`;
}

/**
 * One `.or()` filter per word: every word must appear in at least one column, in any order, so
 * "Santos, Maria" finds Maria Santos. The value is quoted because PostgREST gives commas, dots and
 * brackets a meaning of their own inside `or`.
 */
export function wordFilters(text: string, columns: string[]) {
  return text.split(/[\s,]+/).filter(Boolean).slice(0, 6).map((word) => {
    const value = likePattern(word).replace(/[\\"]/g, "\\$&");
    return columns.map((c) => `${c}.ilike."${value}"`).join(",");
  });
}
