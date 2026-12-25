/** One row of an aggregated post-reaction breakdown, from get_post_reaction_summary. */
export interface ReactionSummary {
  content_id: string | null;   // null if the sticker was deleted from the catalog
  sticker_title: string;
  sticker_url: string | null;
  reaction_count: number;
}

export interface Badge {
  id: string;
  name: string;
  description?: string;
  icon: string;
  color: string;
  tier: 'standard' | 'silver' | 'gold' | 'platinum';
  is_active: boolean;
  created_at: string;
}

/** A badge award. Revocation is soft, so always filter `revoked_at is null` when reading. */
export interface UserBadge {
  id: string;
  badge_id: string;
  user_id: string;
  granted_by?: string;
  reason?: string;
  granted_at: string;
  revoked_at?: string | null;
  badge?: Badge;
}

export interface Profile {
  id: string;
  role: 'employee' | 'admin';
  featured_badge_id?: string | null;
  featured_badge?: Badge | null;
  full_name?: string;
  job_title?: string;
  department?: string;
  balance: number;
  is_active: boolean;
  approved_at?: string | null;  // null until an admin first switches the account on
  location?: string;
  skills?: string;
  interests?: string;
  bio?: string;
  avatar_url?: string;
}

export interface Post {
  id: string;
  author_id: string;
  content: string | null;       // always null on a share: the original's text is never copied
  image_url?: string | null;
  created_at: string;
  likes_count: number;
  comments_count: number;
  shares_count: number;
  author?: Profile;
  is_share: boolean;            // stays true after the original is deleted
  shared_post_id?: string | null;
  shared_post?: Post | null;
  share_comment?: string | null;
}

export interface Comment {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
  parent_id?: string;
  likes_count: number;
  user?: Profile;
  replies?: Comment[];
}

/** Mirrors the `content_type` Postgres enum. Keep in sync with src/lib/contentType.tsx. */
export type ContentType = 'movie' | 'game' | 'sticker';

export interface Perk {
  id: string;
  title: string;
  description: string;
  price: number;
  content_type: ContentType;
  thumbnail_url?: string;
  shortcode?: string | null;  // stickers only: the :name: used to type it inline
  is_active: boolean;         // false when an admin took it off sale, or out of the sticker picker
  created_at: string;
}

/** A row from `user_inventory` joined with its catalog item. */
export interface InventoryItem {
  user_id: string;
  content_id: string;
  acquired_at?: string;
  content?: Perk;
}

export interface Connection {
  id: string;
  requester_id: string;
  recipient_id: string;
  status: 'pending' | 'accepted';
  requester?: Profile;
  recipient?: Profile;
}

export interface Department {
  id: string;
  name: string;
  description?: string;
  color?: string;
  head?: { id: string; full_name?: string; job_title?: string };
  created_at: string;
}

export interface DepartmentMember {
  id: string;
  department_id: string;
  user_id: string;
  role: 'head' | 'member';
  status: 'pending' | 'accepted';
  department?: Department;
  user?: Profile;
}

export interface LedgerLog {
  id: string;
  user_id: string;
  amount: number;
  transaction_type: string;
  description: string;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  message: string;      // NOT NULL in the DB
  source_id?: string;   // post id, connection id, etc. — depends on `type`
  is_read: boolean;
  created_at: string;
}
